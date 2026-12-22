import type { Server } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, env } from './config/index.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server: Server | undefined;
let isShuttingDown = false;

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`Received ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => (error ? reject(error) : resolve()));
        if (typeof server?.closeAllConnections === 'function') {
          server.closeAllConnections();
        }
      });
      console.log('HTTP server closed cleanly.');
    }

    await disconnectDatabase();
    console.log('Database connection closed cleanly.');

    clearTimeout(forceExitTimer);
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forceExitTimer);
    console.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  await connectDatabase();
  console.log('PostgreSQL connection verified.');

  const app = createApp();
  server = app.listen(env.port, () => {
    console.log(`FleetFlow API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT', 0));
process.on('SIGTERM', () => void shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  void shutdown('uncaughtException', 1);
});

bootstrap().catch(async (error) => {
  console.error('Failed to start FleetFlow API:', error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
