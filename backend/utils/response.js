import { serialize } from './money.js';

export function sendData(response, data, status = 200) {
  response.status(status).json({ data: serialize(data) });
}

export function sendList(response, items, pagination, status = 200) {
  response.status(status).json({ data: serialize(items), pagination });
}
