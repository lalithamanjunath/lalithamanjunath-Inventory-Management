import { useRef } from 'react';

export function useIdempotencyKey() {
  const submission = useRef(null);
  return (payload) => {
    const serialized = JSON.stringify(payload);
    if (submission.current?.payload !== serialized) {
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      submission.current = { payload: serialized, key };
    }
    return submission.current.key;
  };
}
