import { useEffect, useRef, useState } from "react";

const DEFAULT_CLOSE_MS = 430;

const getCloseDelay = (closeDurationMs: number) => {
  if (typeof window === "undefined") return closeDurationMs;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : closeDurationMs;
};

export function useBlackholePresence(isOpen: boolean, closeDurationMs = DEFAULT_CLOSE_MS) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }

    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      return;
    }

    if (!shouldRender) return;

    const delay = getCloseDelay(closeDurationMs);
    if (delay === 0) {
      setShouldRender(false);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setShouldRender(false);
      setIsClosing(false);
    }, delay);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    };
  }, [isOpen, closeDurationMs, shouldRender]);

  return { shouldRender, isClosing };
}

export function useBlackholeValue<T>(value: T | null, closeDurationMs = DEFAULT_CLOSE_MS) {
  const [renderedValue, setRenderedValue] = useState<T | null>(value);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }

    if (value !== null) {
      setRenderedValue(value);
      setIsClosing(false);
      return;
    }

    if (renderedValue === null) return;

    const delay = getCloseDelay(closeDurationMs);
    if (delay === 0) {
      setRenderedValue(null);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setRenderedValue(null);
      setIsClosing(false);
    }, delay);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    };
  }, [value, closeDurationMs, renderedValue]);

  return { renderedValue, isClosing };
}
