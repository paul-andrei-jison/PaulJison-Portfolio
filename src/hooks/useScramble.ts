'use client';
import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

const UPPER = 'ABCDEFGHJKLNPRSTUVXYZ0123456789#/<>+';
const LOWER = 'abcdefghknopqrstuvxyz0123456789';
const FRAME_MS = 45;

// Lowercase letters get lowercase glyphs, so the scrambled text stays close to its final width.
const scramble = (text: string) =>
  text.replace(/\S/g, (char) => {
    const glyphs = /[a-z]/.test(char) ? LOWER : UPPER;
    return glyphs[Math.floor(Math.random() * glyphs.length)];
  });

/** Decodes `text` left to right on mount. Returns the settled part and the still-scrambled rest. */
export function useScramble(text: string, { delay = 0, duration = 1 } = {}) {
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState({ settled: text, noise: '' });

  useEffect(() => {
    if (reducedMotion) return;
    let lastUpdate = 0;
    const controls = animate(0, text.length, {
      delay,
      duration,
      ease: 'linear',
      onUpdate: (progress) => {
        const now = performance.now();
        if (progress < text.length && now - lastUpdate < FRAME_MS) return;
        lastUpdate = now;
        const count = Math.floor(progress);
        setFrame({ settled: text.slice(0, count), noise: scramble(text.slice(count)) });
      },
    });
    return () => controls.stop();
  }, [text, delay, duration, reducedMotion]);

  return frame;
}
