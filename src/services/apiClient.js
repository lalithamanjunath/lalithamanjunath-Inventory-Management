import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export function apiErrorMessage(error, fallback) {
  const body = error.response?.data?.error;
  return body?.details?.[0]?.message || body?.message || fallback;
}

export async function listAll(path, { signal, params } = {}) {
  const items = [];
  let page = 1;
  let totalPages;
  do {
    const { data } = await apiClient.get(path, { signal, params: { ...params, page, limit: 100 } });
    items.push(...data.data);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}

export default apiClient;
