import type { Server } from 'node:http';
import app from './app';
import { config } from './config';
import { closeDatabases, connectDatabases } from './config/databases';
import { getErrorDetails } from './utils/error-details';
import logger from './utils/logger';

let server: Server | undefined;
let isShuttingDown = false;

export async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  logger.info('Shutting down HTTP server', { signal });

  let shutdownFailed = false;

  if (server) {
    const currentServer = server;
    try {
      await new Promise<void>((resolve, reject) => {
        currentServer.close((error) =>
          error ? reject(error) : resolve(),
        );
      });
    } catch (error: unknown) {
      shutdownFailed = true;
      logger.error('Failed to close HTTP server', getErrorDetails(error));
    }
  }

  try {
    await closeDatabases();
  } catch (error: unknown) {
    shutdownFailed = true;
    logger.error('Failed to close database connections', getErrorDetails(error));
  }

  if (!shutdownFailed) {
    logger.info('Database connections closed');
  }
  process.exitCode = shutdownFailed ? 1 : 0;
}

export async function startServer(): Promise<void> {
  try {
    await connectDatabases();
    if (isShuttingDown) {
      await closeDatabases();
      return;
    }
    server = app.listen(config.port, () => {
      logger.info('HTTP server listening', { port: config.port });
    });
  } catch (error: unknown) {
    logger.error('Failed to connect to databases', getErrorDetails(error));
    try {
      await closeDatabases();
    } catch (closeError: unknown) {
      logger.error(
        'Failed to close databases after startup error',
        getErrorDetails(closeError),
      );
    }
    process.exitCode = 1;
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void startServer();
