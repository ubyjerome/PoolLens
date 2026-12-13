import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface Props {
  value: number | null | undefined;
  format: (value: number | null) => string;
  className?: string;
  durationMs?: number;
}

export function AnimatedNumber({ value, format, className, durationMs = 520 }: Props) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState<number | null>(value ?? null);
  const frame = useRef<number | null>(null);
  const current = useRef<number | null>(value ?? null);

  useEffect(() => {
    if (value === null || value === undefined) {
      current.current = null;
      setDisplay(null);
      return;
    }
    const from = current.current;
    if (reduce || from === null || from === value) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      const next = from + (value - from) * eased;
      setDisplay(next);
      if (t < 1) {
        frame.current = requestAnimationFrame(tick);
      } else {
        current.current = value;
        setDisplay(value);
      }
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      current.current = value;
    };
  }, [value, reduce, durationMs]);

  return (
    <span className={`tabular ${className ?? ''}`} aria-live="off">
      {format(display)}
    </span>
  );
}
