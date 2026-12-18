import { createServer } from 'node:http';
import { config } from './config';
import { closeDatabases, connectDatabases } from './config/databases';
import { app } from './container';
import { getErrorDetails } from './utils/error-details';
import logger from './utils/logger';
import { createShutdownHandler } from './utils/shutdown';

async function startServer(): Promise<void> {
  try {
    await connectDatabases();
    const server = createServer(app);
    const shutdown = createShutdownHandler(
      server,
      [closeDatabases],
      config.shutdownTimeoutMs,
      logger,
    );

    process.on('SIGINT', () => {
      void shutdown('SIGINT');
    });
    process.on('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
    process.on('unhandledRejection', (reason: unknown) => {
      logger.error('Unhandled promise rejection', getErrorDetails(reason));
      void shutdown('unhandledRejection');
    });
    process.on('uncaughtException', (error: Error) => {
      logger.error('Uncaught exception', getErrorDetails(error));
      void shutdown('uncaughtException');
    });

    server.listen(config.port, () => {
      logger.info('HTTP server listening', { port: config.port });
    });
  } catch (error: unknown) {
    logger.error('Failed to start HTTP server', getErrorDetails(error));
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

void startServer();
