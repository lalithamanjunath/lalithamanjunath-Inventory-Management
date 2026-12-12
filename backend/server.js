import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, getDatabaseReadiness } from './config/database.js';
import { getEnv } from './config/env.js';

async function startServer() {
  const fileEnv = {};
  dotenv.config({
    path: process.env.DOTENV_CONFIG_PATH ?? fileURLToPath(new URL('.env', import.meta.url)),
    processEnv: fileEnv,
    quiet: true,
  });
  if ((process.env.NODE_ENV ?? fileEnv.NODE_ENV ?? 'development') === 'development' && !process.env.DOTENV_CONFIG_PATH) {
    dotenv.config({
      path: fileURLToPath(new URL('.env.local', import.meta.url)),
      processEnv: fileEnv,
      override: true,
      quiet: true,
    });
  }
  const env = getEnv({ ...fileEnv, ...process.env });
  const server = createServer(createApp({ env }));
  const shutdown = new AbortController();

  function requestShutdown(signal) {
    if (shutdown.signal.aborted) return;
    console.log(`Received ${signal}; shutting down.`);
    shutdown.abort();
  }

  process.once('SIGINT', requestShutdown);
  process.once('SIGTERM', requestShutdown);

  try {
    if (env.mongodbUri) {
      try {
        await connectDatabase(env.mongodbUri, { nodeEnv: env.nodeEnv });
      } catch (error) {
        if (error.syscall === 'querySrv' || error.syscall === 'queryTxt') {
          const detail = error.code === 'ETIMEOUT' ? 'timed out' : 'failed';
          throw new Error(`MongoDB DNS lookup ${detail}. Check DNS resolution for the host in MONGODB_URI.`);
        }
        throw new Error('Could not connect to MongoDB. Check MONGODB_URI and database availability.');
      }

      if (shutdown.signal.aborted) return;
      const readiness = await getDatabaseReadiness(true);
      if (readiness.transactions === 'supported') {
        console.log('MongoDB connection established and transaction support detected.');
      } else {
        console.warn('MongoDB transaction readiness check failed. Check /api/ready and the replica-set configuration.');
      }
    } else {
      console.warn('MONGODB_URI is not set. Database-backed routes will return 503.');
    }

    if (shutdown.signal.aborted) return;
    server.listen(env.port, '0.0.0.0');
    await once(server, 'listening');
    console.log(`Inventory API listening on port ${env.port}.`);

    if (!shutdown.signal.aborted) await once(shutdown.signal, 'abort');
  } finally {
    try {
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
    } finally {
      process.off('SIGINT', requestShutdown);
      process.off('SIGTERM', requestShutdown);
      try {
        await disconnectDatabase();
      } catch {
        console.error('Could not close the MongoDB connection.');
        process.exitCode = 1;
      }
    }
  }
}

startServer().catch((error) => {
  console.error(`Backend server failed: ${error.message}`);
  process.exitCode = 1;
});
