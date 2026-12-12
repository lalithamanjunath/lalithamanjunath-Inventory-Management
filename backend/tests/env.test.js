import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getEnv } from '../config/env.js';

const validEnvironment = {
  PORT: '4000',
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:3000',
  MONGODB_URI: '',
  JWT_SECRET: '',
};

test('environment parser applies safe local defaults and accepts an unset database URI', () => {
  const env = getEnv({});

  assert.equal(env.port, 4000);
  assert.equal(env.nodeEnv, 'development');
  assert.equal(env.clientUrl, 'http://localhost:3000');
  assert.equal(env.mongodbUri, '');
});

test('environment parser accepts a valid backend configuration', () => {
  const env = getEnv(validEnvironment);

  assert.equal(env.port, 4000);
  assert.equal(env.nodeEnv, 'test');
  assert.equal(env.clientUrl, 'http://localhost:3000');
});

test('environment parser rejects an invalid port', () => {
  assert.throws(() => getEnv({ ...validEnvironment, PORT: 'not-a-port' }), /PORT must be an integer/);
});

test('environment parser rejects an unsupported MongoDB URI scheme', () => {
  assert.throws(() => getEnv({ ...validEnvironment, MONGODB_URI: 'https://db.example' }), /MONGODB_URI must use mongodb/);
});
