import mongoose from 'mongoose';

const connectionStates = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

mongoose.connection.on('error', () => {
  console.error('MongoDB emitted a connection error.');
});

export async function connectDatabase(uri, { nodeEnv = process.env.NODE_ENV ?? 'development', minPoolSize = 1 } = {}) {
  if (!uri) throw new Error('MONGODB_URI is required to connect to MongoDB.');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    appName: 'small-business-inventory-api',
    serverSelectionTimeoutMS: 10000,
    autoIndex: nodeEnv !== 'production',
    maxPoolSize: 20,
    minPoolSize,
  });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

export function getDatabaseState(configured = Boolean(process.env.MONGODB_URI), connection = mongoose.connection) {
  if (!configured) return 'not_configured';
  return connectionStates[connection.readyState] ?? 'unknown';
}

export async function getDatabaseReadiness(configured, connection = mongoose.connection) {
  const database = getDatabaseState(configured, connection);
  if (database !== 'connected') return { database, transactions: 'unavailable' };

  try {
    const hello = await connection.db.admin().command({ hello: 1 }, {
      readPreference: 'primary',
      signal: AbortSignal.timeout(3000),
    });
    const currentState = getDatabaseState(configured, connection);
    if (currentState !== 'connected') {
      return { database: currentState, transactions: 'unavailable' };
    }

    const isSharded = hello.msg === 'isdbgrid';
    const supportsTransactions = (isSharded || Boolean(hello.setName))
      && Number.isFinite(hello.logicalSessionTimeoutMinutes)
      && hello.maxWireVersion >= (isSharded ? 8 : 7);

    if (!supportsTransactions) return { database, transactions: 'unsupported' };
    return { database, transactions: hello.isWritablePrimary ? 'supported' : 'unavailable' };
  } catch {
    return { database: getDatabaseState(configured, connection), transactions: 'unavailable' };
  }
}
