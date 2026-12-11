import { createApp } from './app.js';
import { connectDatabase, getDatabaseState } from './config/database.js';
import { getEnv } from './config/env.js';
import * as models from './models/index.js';
import { serviceUnavailable } from './utils/HttpError.js';

export function createServerlessApp(env = getEnv()) {
  let initialization;
  let indexesReady = false;

  async function prepareDatabase(request, _response, next) {
    if (!env.mongodbUri || request.path === '/health') return next();

    if (!initialization && (!indexesReady || getDatabaseState(true) !== 'connected')) {
      initialization = (async () => {
        if (getDatabaseState(true) !== 'connected') {
          await connectDatabase(env.mongodbUri, { nodeEnv: env.nodeEnv, minPoolSize: 0 });
        }
        if (!indexesReady) {
          await Promise.all(Object.values(models).map((model) => model.createIndexes()));
          indexesReady = true;
        }
      })().finally(() => { initialization = undefined; });
    }

    try {
      await initialization;
      next();
    } catch {
      next(serviceUnavailable('Could not initialize the inventory database.'));
    }
  }

  return createApp({ env, prepareDatabase });
}
