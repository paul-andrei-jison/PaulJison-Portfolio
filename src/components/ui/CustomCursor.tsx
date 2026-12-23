'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

const QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const SPRING = { stiffness: 350, damping: 28, mass: 0.6 };
const SCALES = { default: 1, card: 1.35, control: 1.8 };

type CursorState = keyof typeof SCALES;

function subscribe(callback: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function stateFor(target: EventTarget | null): CursorState {
  if (!(target instanceof Element)) return 'default';
  if (target.closest('a, button, input')) return 'control';
  return target.closest('[data-cursor="card"]') ? 'card' : 'default';
}

function CursorRing() {
  const targetX = useMotionValue(-100);
  const targetY = useMotionValue(-100);
  const x = useSpring(targetX, SPRING);
  const y = useSpring(targetY, SPRING);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<CursorState>('default');

  useEffect(() => {
    let entered = false;
    const onMove = (e: PointerEvent) => {
      targetX.set(e.clientX);
      targetY.set(e.clientY);
      if (!entered) {
        // Start at the pointer instead of flying in from the corner.
        entered = true;
        x.jump(e.clientX);
        y.jump(e.clientY);
        setVisible(true);
      }
    };
    const onOver = (e: PointerEvent) => setState(stateFor(e.target));
    const onLeave = () => { entered = false; setVisible(false); };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onOver, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onOver);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [targetX, targetY, x, y]);

  return (
    <motion.div aria-hidden data-testid="cursor-ring" style={{ x, y }} className="pointer-events-none fixed left-0 top-0 z-[100]">
      <motion.div
        initial={false}
        animate={{ scale: SCALES[state], opacity: visible ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
        className="-ml-3.5 -mt-3.5 size-7 rounded-full border border-cyan/70 bg-cyan/[0.05]"
      />
    </motion.div>
  );
}

/** A ring that trails the normal cursor. Mouse users only; off for touch and reduced motion. */
export default function CustomCursor() {
  const enabled = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  return enabled ? <CursorRing /> : null;
}
