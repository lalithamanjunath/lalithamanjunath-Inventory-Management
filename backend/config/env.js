const supportedModes = new Set(['development', 'test', 'production']);

export function getEnv(source = process.env) {
  const port = Number(source.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const nodeEnv = source.NODE_ENV ?? 'development';
  if (!supportedModes.has(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  const clientUrl = source.CLIENT_URL ?? 'http://localhost:3000';
  let parsedClientUrl;
  try {
    parsedClientUrl = new URL(clientUrl);
  } catch {
    throw new Error('CLIENT_URL must be a valid absolute URL.');
  }
  if (!['http:', 'https:'].includes(parsedClientUrl.protocol)) {
    throw new Error('CLIENT_URL must use HTTP or HTTPS.');
  }

  const mongodbUri = (source.MONGODB_URI ?? '').trim();
  if (mongodbUri && !/^mongodb(?:\+srv)?:\/\//i.test(mongodbUri)) {
    throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv://.');
  }

  const jwtSecret = source.JWT_SECRET ?? '';
  if (jwtSecret && Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }
  if (nodeEnv === 'production' && !jwtSecret) {
    throw new Error('JWT_SECRET is required in production.');
  }

  const jwtExpiresIn = source.JWT_EXPIRES_IN ?? '1d';
  if (!/^([1-9]\d*)(s|m|h|d)$/.test(jwtExpiresIn)) {
    throw new Error('JWT_EXPIRES_IN must use a positive integer followed by s, m, h, or d.');
  }

  return Object.freeze({
    port,
    nodeEnv,
    clientUrl: parsedClientUrl.origin,
    mongodbUri,
    jwtSecret,
    jwtExpiresIn,
    cookieName: source.COOKIE_NAME ?? 'invtrack_session',
    blobReadWriteToken: source.BLOB_READ_WRITE_TOKEN ?? '',
  });
}
