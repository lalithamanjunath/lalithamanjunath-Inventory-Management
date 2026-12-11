import { getDatabaseReadiness, getDatabaseState } from '../config/database.js';

function buildProbePayload(status, database) {
  return {
    status,
    service: 'inventory-api',
    database,
    timestamp: new Date().toISOString(),
  };
}

export function buildHealthPayload(configured, connection) {
  return buildProbePayload('ok', getDatabaseState(configured, connection));
}

export async function buildReadinessPayload(configured, connection) {
  const { database, transactions } = await getDatabaseReadiness(configured, connection);
  const status = transactions === 'supported' ? 'ready' : 'not_ready';
  return {
    ...buildProbePayload(status, database),
    transactions,
  };
}
