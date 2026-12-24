import { useSyncExternalStore } from "react";

export interface StoredValue<T> {
  get: () => T;
  set: (value: T) => void;
  subscribe: (onChange: () => void) => () => void;
  fallback: T;
}

/**
 * A value kept in this browser and shared between tabs. If storage is blocked, it lasts until the page closes.
 * `parse` receives untrusted data and returns null when it cannot be used.
 */
export function createStoredValue<T>(
  key: string,
  fallback: T,
  parse: (value: unknown) => T | null,
): StoredValue<T> {
  const listeners = new Set<() => void>();
  let current: T | undefined;

  function read(): T {
    try {
      const text = localStorage.getItem(key);
      return text === null ? fallback : (parse(JSON.parse(text)) ?? fallback);
    } catch {
      return fallback;
    }
  }

  function refresh(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return;
    current = read();
    listeners.forEach((notify) => notify());
  }

  return {
    fallback,
    get: () => (current ??= read()),
    set: (value) => {
      current = value;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        console.warn(`Saving ${key} failed`, error);
      }
      listeners.forEach((notify) => notify());
    },
    subscribe: (onChange) => {
      if (listeners.size === 0) window.addEventListener("storage", refresh);
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0) window.removeEventListener("storage", refresh);
      };
    },
  };
}

export function useStoredValue<T>(stored: StoredValue<T>): T {
  return useSyncExternalStore(stored.subscribe, stored.get, () => stored.fallback);
}
