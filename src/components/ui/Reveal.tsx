'use client';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface Props {
  children: ReactNode;
  className?: string;
  /** Seconds. Offset siblings to stagger them. */
  delay?: number;
  as?: 'div' | 'li';
}

/** Glides, scales and sharpens its content into place the first time it scrolls into view. */
export default function Reveal({ children, className, delay = 0, as = 'div' }: Props) {
  const Tag = as === 'li' ? motion.li : motion.div;

  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 48, scale: 0.96, filter: 'blur(10px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Tag>
  );
}
