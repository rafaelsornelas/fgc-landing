import { useSyncExternalStore } from 'react';

const noSubscription = () => () => {};

/** Falso no servidor e na hidratação, verdadeiro depois: para telas que dependem do que está guardado no navegador. */
export function useIsBrowser() {
  return useSyncExternalStore(noSubscription, () => true, () => false);
}
