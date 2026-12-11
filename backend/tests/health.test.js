import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../app.js';
import { getEnv } from '../config/env.js';

let server;
let baseUrl;

const env = getEnv({ NODE_ENV: 'test' });

before(async () => {
  server = createApp({ env }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('GET /api/health reports the API process is running', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'inventory-api');
  assert.equal(body.database, 'not_configured');
  assert.ok(Number.isNaN(Date.parse(body.timestamp)) === false);
});

test('GET /api/ready returns 503 when MongoDB is unconfigured', async () => {
  const response = await fetch(`${baseUrl}/api/ready`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(body.status, 'not_ready');
  assert.equal(body.database, 'not_configured');
  assert.equal(body.transactions, 'unavailable');
});

async function assertProbes(databaseConnection, expected) {
  const probeServer = createApp({
    env: { ...env, mongodbUri: 'mongodb://localhost:27017/invtrack' },
    databaseConnection,
  }).listen(0, '127.0.0.1');
  try {
    await once(probeServer, 'listening');
    const url = `http://127.0.0.1:${probeServer.address().port}/api`;
    const health = await fetch(`${url}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).database, expected.database);

    const ready = await fetch(`${url}/ready`);
    assert.equal(ready.status, expected.httpStatus);
    const { status, database, transactions } = await ready.json();
    assert.equal(status, expected.httpStatus === 200 ? 'ready' : 'not_ready');
    assert.equal(database, expected.database);
    assert.equal(transactions, expected.transactions);
  } finally {
    const closed = once(probeServer, 'close');
    probeServer.close();
    await closed;
  }
}

const writableReplica = { setName: 'rs0', isWritablePrimary: true, maxWireVersion: 21, logicalSessionTimeoutMinutes: 30 };

function connectedMongo(hello) {
  return {
    readyState: 1,
    db: {
      admin: () => ({
        command: async (command, options) => {
          assert.deepEqual(command, { hello: 1 });
          assert.equal(options.readPreference, 'primary');
          assert.ok(options.signal instanceof AbortSignal);
          return hello;
        },
      }),
    },
  };
}

test('readiness returns 200 for a connected, writable replica set', async () => {
  await assertProbes(connectedMongo(writableReplica), {
    httpStatus: 200, database: 'connected', transactions: 'supported',
  });
});

test('readiness returns 503 for a configured but disconnected database', async () => {
  await assertProbes({ readyState: 0 }, {
    httpStatus: 503, database: 'disconnected', transactions: 'unavailable',
  });
});

test('readiness returns 503 for standalone MongoDB even when connected', async () => {
  await assertProbes(connectedMongo({ ...writableReplica, setName: undefined }), {
    httpStatus: 503, database: 'connected', transactions: 'unsupported',
  });
});

test('readiness returns 503 when the connected replica is not writable', async () => {
  await assertProbes(connectedMongo({ ...writableReplica, isWritablePrimary: false }), {
    httpStatus: 503, database: 'connected', transactions: 'unavailable',
  });
});

test('readiness returns 503 when the server cannot confirm MongoDB capabilities', async () => {
  const connection = {
    readyState: 1,
    db: { admin: () => ({ command: async () => { throw new Error('Connection lost'); } }) },
  };
  await assertProbes(connection, {
    httpStatus: 503, database: 'connected', transactions: 'unavailable',
  });
});

test('the API preflight allows credentials for the configured frontend origin', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: env.clientUrl,
      'Access-Control-Request-Method': 'GET',
    },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), env.clientUrl);
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
});

test('unknown API routes return the standard 404 JSON shape', async () => {
  const response = await fetch(`${baseUrl}/api/not-implemented`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error.code, 'NOT_FOUND');
});

test('malformed JSON is returned as a client error', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'REQUEST_ERROR');
});
