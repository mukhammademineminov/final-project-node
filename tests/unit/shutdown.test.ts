import { createServer, type Server } from 'node:http';
import {
  createShutdownHandler,
  type ShutdownLogger,
} from '../../src/utils/shutdown';

function createLogger(): jest.Mocked<ShutdownLogger> {
  return {
    info: jest.fn(),
    error: jest.fn(),
  };
}

async function listen(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
}

describe('graceful shutdown handler', () => {
  it('closes the HTTP server and every resource, then exits successfully', async () => {
    const server = createServer((_req, res) => res.end('ok'));
    await listen(server);
    const logger = createLogger();
    const closes = [jest.fn(async () => undefined), jest.fn(async () => undefined)];
    const exit = jest.fn();
    const shutdown = createShutdownHandler(server, closes, 1000, logger, exit);

    await shutdown('SIGTERM');

    expect(server.listening).toBe(false);
    expect(closes.map((close) => close.mock.calls.length)).toEqual([1, 1]);
    expect(exit).toHaveBeenCalledWith(0);
    expect(logger.info).toHaveBeenCalledWith(
      'Graceful shutdown completed',
      { exitCode: 0 },
    );
  });

  it('logs a failed close callback, still closes remaining resources, and exits with 1', async () => {
    const server = createServer((_req, res) => res.end('ok'));
    await listen(server);
    const logger = createLogger();
    const closes = [
      jest.fn(async () => {
        throw new Error('postgres://user:password@database.example/library');
      }),
      jest.fn(async () => undefined),
    ];
    const exit = jest.fn();
    const shutdown = createShutdownHandler(server, closes, 1000, logger, exit);

    await shutdown('SIGINT');

    expect(closes.map((close) => close.mock.calls.length)).toEqual([1, 1]);
    expect(logger.error).toHaveBeenCalledWith(
      'Failed to close a resource during shutdown',
      { errorName: 'Error' },
    );
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(
      'postgres://user:password',
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('forces exit with 1 when a close callback exceeds the timeout', async () => {
    const server = createServer((_req, res) => res.end('ok'));
    await listen(server);

    const logger = createLogger();
    const exit = jest.fn();
    const close = jest.fn(
      () => new Promise<void>(() => undefined),
    );
    const shutdown = createShutdownHandler(
      server,
      [close],
      20,
      logger,
      exit,
      1000,
    );

    await shutdown('SIGTERM');
    expect(close).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(logger.error).toHaveBeenCalledWith(
      'Shutdown timed out; forcing exit',
      { timeoutMs: 20 },
    );
  });

  it('runs only once when another signal arrives during shutdown', async () => {
    const server = createServer((_req, res) => res.end('ok'));
    await listen(server);
    const logger = createLogger();
    const close = jest.fn(async () => undefined);
    const exit = jest.fn();
    const shutdown = createShutdownHandler(server, [close], 1000, logger, exit);

    await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);

    expect(close).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledTimes(2);
    expect(exit).toHaveBeenCalledTimes(1);
  });
});
