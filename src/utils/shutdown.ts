import type { Server } from 'node:http';

export interface ShutdownLogger {
  info(message: string, metadata?: Record<string, unknown>): unknown;
  error(message: string, metadata?: Record<string, unknown>): unknown;
}

export type ShutdownExit = (code: number) => void;

function safeErrorName(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

export function createShutdownHandler(
  server: Server,
  closeCallbacks: readonly (() => Promise<void>)[],
  timeoutMs: number,
  logger: ShutdownLogger,
  exit: ShutdownExit = (code) => {
    process.exit(code);
  },
  gracePeriodMs = 250,
): (signal: string) => Promise<void> {
  let shutdownPromise: Promise<void> | undefined;

  return (signal: string): Promise<void> => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    logger.info('Graceful shutdown started', { signal });
    let timedOut = false;
    let failed = false;
    let timeoutHandle: NodeJS.Timeout | undefined;
    let graceHandle: NodeJS.Timeout | undefined;
    let resolveTimeout: (() => void) | undefined;

    const timeoutPromise = new Promise<void>((resolve) => {
      resolveTimeout = resolve;
      timeoutHandle = setTimeout(() => {
        timedOut = true;
        logger.error('Shutdown timed out; forcing exit', { timeoutMs });
        server.closeAllConnections?.();
        exit(1);
        resolve();
      }, timeoutMs);
    });

    const shutdownTask = (async (): Promise<void> => {
      const serverClosed = new Promise<void>((resolve) => {
        try {
          server.close((error?: Error) => {
            if (error) {
              failed = true;
              logger.error('Failed to close HTTP server', {
                errorName: safeErrorName(error),
              });
            }
            resolve();
          });
        } catch (error: unknown) {
          failed = true;
          logger.error('Failed to close HTTP server', {
            errorName: safeErrorName(error),
          });
          resolve();
        }
      });

      graceHandle = setTimeout(() => {
        server.closeIdleConnections?.();
        server.closeAllConnections?.();
      }, gracePeriodMs);

      await serverClosed;
      if (graceHandle) {
        clearTimeout(graceHandle);
      }

      for (const close of closeCallbacks) {
        try {
          await close();
        } catch (error: unknown) {
          failed = true;
          logger.error('Failed to close a resource during shutdown', {
            errorName: safeErrorName(error),
          });
        }
      }

      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
      if (!timedOut) {
        logger.info('Graceful shutdown completed', {
          exitCode: failed ? 1 : 0,
        });
        exit(failed ? 1 : 0);
      }
    })();

    shutdownPromise = Promise.race([
      shutdownTask,
      timeoutPromise,
    ]).finally(() => {
      if (graceHandle) {
        clearTimeout(graceHandle);
      }
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
      resolveTimeout?.();
    });

    return shutdownPromise;
  };
}
