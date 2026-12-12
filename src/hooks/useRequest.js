import { useEffect, useMemo, useState } from 'react';
import apiClient, { apiErrorMessage } from '../services/apiClient.js';

export function useRequest(load, fallback) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!load) return undefined;
    const controller = new AbortController();
    load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ data, load, attempt });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ error: apiErrorMessage(error, fallback), load, attempt });
    });
    return () => controller.abort();
  }, [load, fallback, attempt]);

  const current = result && result.load === load && result.attempt === attempt ? result : null;
  return { data: current?.data, error: current?.error, reload: () => setAttempt((value) => value + 1) };
}

export function usePage(path, params) {
  const [position, setPosition] = useState({ key: '', page: 1 });
  const query = new URLSearchParams(params);
  const key = query.toString();
  const page = position.key === key ? position.page : 1;
  query.set('page', page);
  query.set('limit', 15);
  const url = `${path}?${query}`;
  const load = useMemo(() => (signal) => apiClient.get(url, { signal }).then(({ data }) => data), [url]);
  return { ...useRequest(load, 'Could not load records.'), page, setPage: (next) => setPosition({ key, page: next }) };
}
