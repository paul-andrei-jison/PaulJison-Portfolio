'use client';
import type { PointerEvent, ReactNode } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { cn } from '@/lib/cn';

interface Props {
  children: ReactNode;
  /** Styles the card surface. */
  className?: string;
  /** Maximum tilt in degrees. Use less on large cards. */
  tilt?: number;
  onMouseEnter?: () => void;
}

const SPRING = { stiffness: 180, damping: 20, mass: 0.6 };

export default function SpotlightCard({ children, className, tilt = 8, onMouseEnter }: Props) {
  const reducedMotion = useReducedMotion();
  const rotateX = useSpring(0, SPRING);
  const rotateY = useSpring(0, SPRING);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const surface = useMotionTemplate`radial-gradient(420px circle at ${x}px ${y}px, rgba(56, 189, 248, 0.09), transparent 70%)`;
  const border = useMotionTemplate`radial-gradient(320px circle at ${x}px ${y}px, rgba(56, 189, 248, 0.75), rgba(56, 189, 248, 0.2) 45%, transparent 75%)`;

  // Measured on the untilted wrapper, so the tilt doesn't feed back into itself.
  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    x.set(px);
    y.set(py);
    if (reducedMotion) return;
    rotateX.set((0.5 - py / rect.height) * tilt);
    rotateY.set((px / rect.width - 0.5) * tilt);
  };

  const handleLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <div
      data-cursor="card"
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onMouseEnter={onMouseEnter}
      className="group/spotlight h-full"
    >
      <motion.div style={{ rotateX, rotateY, transformPerspective: 1200 }} className={cn('relative h-full overflow-hidden', className)}>
        {children}
        <motion.div
          aria-hidden
          style={{ background: surface }}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100"
        />
        <motion.div
          aria-hidden
          style={{ background: border }}
          className="ring-mask pointer-events-none absolute inset-0 rounded-[inherit] p-px opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100"
        />
      </motion.div>
    </div>
  );
}
