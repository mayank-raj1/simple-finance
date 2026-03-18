"use client";

import { useEffect, useRef, useState } from "react";

export function useAnimatedValue(
  target: number,
  options?: { duration?: number; precision?: number }
) {
  const duration = options?.duration ?? 1000;
  const precision = options?.precision ?? 0;
  const [value, setValue] = useState(0);
  const frameRef = useRef<number>(0);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
      }

      const progress = Math.min(
        (timestamp - startTimeRef.current) / duration,
        1
      );
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const nextValue = target * easedProgress;
      const factor = 10 ** precision;

      setValue(Math.round(nextValue * factor) / factor);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameRef.current);
  }, [duration, precision, target]);

  return value;
}
