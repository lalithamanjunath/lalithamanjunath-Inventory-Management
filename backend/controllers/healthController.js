import { buildHealthPayload, buildReadinessPayload } from '../services/healthService.js';

export function getHealth(request, response) {
  const { config, databaseConnection } = request.app.locals;
  response.status(200).json(buildHealthPayload(Boolean(config.mongodbUri), databaseConnection));
}

export async function getReadiness(request, response) {
  const { config, databaseConnection } = request.app.locals;
  const payload = await buildReadinessPayload(Boolean(config.mongodbUri), databaseConnection);
  response.set('Cache-Control', 'no-store').status(payload.status === 'ready' ? 200 : 503).json(payload);
}
