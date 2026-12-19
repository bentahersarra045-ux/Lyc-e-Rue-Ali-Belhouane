import { useState, useEffect, useCallback } from 'react';

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  validate?: (value: unknown) => value is T
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored === null) return initialValue;
      const parsed: unknown = JSON.parse(stored);
      if (parsed === null || parsed === undefined) return initialValue;
      if (validate) {
        return validate(parsed) ? parsed : initialValue;
      }
      if (Array.isArray(initialValue)) {
        if (!Array.isArray(parsed)) return initialValue;
        const sample = initialValue[0];
        if (sample !== null && typeof sample === 'object' && !Array.isArray(sample)) {
          const cleaned = parsed.filter(
            (item) => item !== null && typeof item === 'object' && !Array.isArray(item)
          );
          return (parsed.length > 0 && cleaned.length === 0 ? initialValue : cleaned) as T;
        }
        return parsed.filter((item) => item !== null && item !== undefined) as T;
      }
      if (typeof initialValue !== 'object' && typeof parsed !== typeof initialValue) {
        return initialValue;
      }
      return parsed as T;
    } catch {
      // Ignore malformed storage entries and fall back to initialValue
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota or storage unavailability errors
    }
  }, [key, value]);

  const reset = useCallback(() => {
    setValue(initialValue);
    try {
      window.localStorage.setItem(key, JSON.stringify(initialValue));
    } catch {
      // Ignore storage errors
    }
  }, [key, initialValue]);

  return [value, setValue, reset] as const;
}
