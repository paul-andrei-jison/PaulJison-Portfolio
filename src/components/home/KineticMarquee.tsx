'use client';
import { useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
} from 'framer-motion';

const ITEMS = ['Python', 'Next.js', 'TypeScript', 'RAG', 'Ollama', 'FastAPI', 'Three.js', 'NumPy', 'Matplotlib', 'AWS'];
const COPIES = 4;
/** Percent of the track per second. One copy is 25%. */
const BASE_SPEED = 1.1;

/** Decorative ticker: speeds up with scroll velocity and follows the scroll direction. */
export default function KineticMarquee() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reducedMotion = useReducedMotion();
  const direction = useRef(-1);

  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const boost = useTransform(velocity, [-2500, 0, 2500], [-7, 0, 7]);
  const skewX = useTransform(velocity, [-2500, 0, 2500], [6, 0, -6]);

  const offset = useMotionValue(0);
  const x = useTransform(offset, (v) => `${wrap(-100 / COPIES, 0, v)}%`);

  useAnimationFrame((_, delta) => {
    if (reducedMotion || !inView) return;
    const push = boost.get();
    if (Math.abs(push) > 0.05) direction.current = push > 0 ? -1 : 1;
    const speed = BASE_SPEED * (1 + Math.abs(push));
    offset.set(offset.get() + direction.current * speed * (Math.min(delta, 50) / 1000));
  });

  return (
    <div ref={ref} aria-hidden data-testid="marquee" className="overflow-hidden border-y border-glass-border bg-glass-bg py-5">
      <motion.div style={{ x, skewX }} className="flex w-max font-mono text-[13px] uppercase tracking-[0.2em] text-text-secondary">
        {Array.from({ length: COPIES }, (_, copy) => (
          <div key={copy} className="flex flex-none">
            {ITEMS.map((item) => (
              <span key={item} className="flex items-center whitespace-nowrap">
                <span className="px-7">{item}</span>
                <span className="size-1 rounded-full bg-cyan" />
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}
