'use client';
import { createContext, useCallback, useContext, useRef, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDimension, type WarpDirection } from '@/context/DimensionContext';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';

/*
 * "Dive & Shatter", in milliseconds:
 *     0 → 180   the page leans towards the clicked button, whose edge flashes
 *   180 → 480   the button breaks into shards that fly past the viewer
 *   320 → 580   streaks rush outwards and the page drops away
 *   420         the destination is swapped in, still hidden
 *   480 → 650   the destination settles into place
 * Everything animates transform and opacity only, and every element is removed at the end.
 */
const SHATTER_AT = 180;
const TUNNEL_AT = 320;
const SWAP_AT = 420;
const LAND_AT = 480;
const LAND_MS = 170;
const RETREAT_MS = 260;
const FADE_MS = 150;
/** Give up waiting for a slow page and show whatever is there. */
const ARRIVAL_TIMEOUT_MS = 5000;

const SHARD_COUNT = 16;
const STREAK_COUNT = 18;
const CYAN = '#38BDF8';
const INDIGO = '#818CF8';
const EASE_IN = 'cubic-bezier(0.5, 0, 0.9, 0.4)';
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

interface DiveOptions {
  /** 1 (default) dives in with the shatter; -1 pulls back out without it. */
  direction?: WarpDirection;
  /** True once the destination is on the page. */
  isReady?: () => boolean;
  /** Runs while the destination is still hidden, e.g. to set the scroll position. */
  onArrive?: () => void;
}

type Dive = (origin: Element, swap: () => void, options?: DiveOptions) => void;

const PortalContext = createContext<Dive | null>(null);

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });
const random = (min: number, max: number) => min + Math.random() * (max - min);

/** The view being shown: the last element marked with data-portal-layer. */
const currentLayer = () => Array.from(document.querySelectorAll<HTMLElement>('[data-portal-layer]')).at(-1);

function animateLayer(layer: HTMLElement | undefined, center: { x: number; y: number }, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  if (!layer) return undefined;
  const rect = layer.getBoundingClientRect();
  const transformOrigin = `${center.x - rect.left}px ${center.y - rect.top}px`;
  return layer.animate(keyframes.map((frame) => ({ ...frame, transformOrigin })), { fill: 'both', ...options });
}

function addPiece(stage: HTMLElement, style: Partial<CSSStyleDeclaration>) {
  const piece = document.createElement('div');
  Object.assign(piece.style, { position: 'absolute', ...style });
  stage.append(piece);
  return piece;
}

function flashEdge(stage: HTMLElement, rect: DOMRect, radius: string) {
  addPiece(stage, {
    left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    borderRadius: radius, border: `2px solid ${CYAN}`, boxShadow: `0 0 28px ${INDIGO}, inset 0 0 18px ${CYAN}`,
  }).animate(
    [{ opacity: 0, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.3)' }],
    { duration: SHATTER_AT + 100, easing: 'ease-out', fill: 'both' },
  );
}

function shatter(stage: HTMLElement, rect: DOMRect, x: number, y: number) {
  const reach = Math.hypot(window.innerWidth, window.innerHeight) * 0.4;
  for (let i = 0; i < SHARD_COUNT; i++) {
    const angle = ((i + random(-0.35, 0.35)) / SHARD_COUNT) * Math.PI * 2;
    const size = random(90, 190);
    const clipPath = `polygon(${random(0, 30)}% ${random(0, 20)}%, ${random(65, 100)}% ${random(0, 35)}%, ${random(70, 100)}% ${random(60, 100)}%, ${random(10, 45)}% ${random(75, 100)}%)`;

    // The gradient shows only as a thin rim around the dark pane.
    const shard = addPiece(stage, {
      left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px`,
      clipPath, background: `linear-gradient(${random(0, 360)}deg, ${CYAN}, ${INDIGO})`,
    });
    const pane = document.createElement('div');
    Object.assign(pane.style, { position: 'absolute', inset: '0', clipPath, background: '#161D2B', opacity: '0.82', transform: 'scale(0.965)' });
    shard.append(pane);

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const distance = reach * random(0.5, 1);
    shard.animate(
      [
        { opacity: 1, transform: `translate3d(${cos * rect.width * 0.35}px, ${sin * rect.height * 0.35}px, 0) scale(0.35) rotateX(0deg) rotateY(0deg)` },
        { opacity: 0.95, offset: 0.65 },
        { opacity: 0, transform: `translate3d(${cos * distance}px, ${sin * distance}px, ${random(300, 620)}px) scale(1.3) rotateX(${random(-110, 110)}deg) rotateY(${random(-110, 110)}deg)` },
      ],
      { duration: random(240, 300), easing: 'cubic-bezier(0.2, 0.6, 0.5, 1)', fill: 'both' },
    );
  }
}

function rushStreaks(stage: HTMLElement, x: number, y: number) {
  const length = Math.max(window.innerWidth, window.innerHeight) * 0.45;
  for (let i = 0; i < STREAK_COUNT; i++) {
    const angle = ((i + random(-0.4, 0.4)) / STREAK_COUNT) * 360;
    const start = `rotate(${angle}deg) translateX(${random(20, 60)}px) scaleX(0.05)`;
    // Drifting up as they rush past reads as falling.
    const end = `translateY(-14vh) rotate(${angle}deg) translateX(${length * random(0.7, 1.2)}px) scaleX(1)`;
    addPiece(stage, {
      left: `${x}px`, top: `${y}px`, width: `${length}px`, height: '2px', transformOrigin: '0 50%',
      background: `linear-gradient(90deg, transparent, ${i % 3 ? CYAN : INDIGO}, transparent)`,
    }).animate(
      [{ opacity: 0, transform: start }, { opacity: 1, offset: 0.4 }, { opacity: 0, transform: end }],
      { duration: 260, easing: EASE_IN, fill: 'both' },
    );
  }
}

/** Provides the transition and draws it above the page. */
export default function PortalTransition({ children }: { children: ReactNode }) {
  const { startWarp } = useDimension();
  const { playTransitionSweep } = useSciFiAudio();
  const stageRef = useRef<HTMLDivElement>(null);
  const isBusy = useRef(false);

  const dive = useCallback<Dive>(async (origin, swap, { direction = 1, isReady = () => true, onArrive } = {}) => {
    const stage = stageRef.current;
    if (!stage || isBusy.current) return;
    isBusy.current = true;

    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = origin.getBoundingClientRect();
    const button = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const startedAt = performance.now();
    const until = (ms: number) => wait(startedAt + ms - performance.now());

    stage.style.display = 'block'; // Also blocks clicks until the landing.
    stage.style.perspectiveOrigin = `${button.x}px ${button.y}px`;
    let leaving: Animation | undefined;

    try {
      if (!reducedMotion) startWarp(direction);

      if (reducedMotion) {
        leaving = animateLayer(currentLayer(), middle, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS });
        await until(FADE_MS);
      } else if (direction === -1) {
        playTransitionSweep();
        leaving = animateLayer(
          currentLayer(), middle,
          [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'translateY(4vh) scale(0.88)' }],
          { duration: RETREAT_MS, easing: EASE_IN },
        );
        await until(RETREAT_MS);
      } else {
        flashEdge(stage, rect, getComputedStyle(origin).borderRadius);
        leaving = animateLayer(
          currentLayer(), button,
          [
            { opacity: 1, transform: 'scale(1)', easing: 'ease-out' },
            { opacity: 1, transform: 'scale(1.06)', offset: SHATTER_AT / SWAP_AT, easing: EASE_IN },
            { opacity: 0, transform: 'translateY(-12vh) scale(1.7)' },
          ],
          { duration: SWAP_AT },
        );
        await until(SHATTER_AT);
        playTransitionSweep();
        shatter(stage, rect, button.x, button.y);
        await until(TUNNEL_AT);
        rushStreaks(stage, button.x, button.y);
        await until(SWAP_AT);
      }

      // Keeps every layer hidden, including the one about to mount, until the landing starts.
      root.dataset.diving = '';
      swap();
      const deadline = performance.now() + ARRIVAL_TIMEOUT_MS;
      do await wait(24); while (!isReady() && performance.now() < deadline);
      onArrive?.();
      if (!reducedMotion && direction === 1) await until(LAND_AT);
    } finally {
      leaving?.cancel();
      const landing = animateLayer(
        currentLayer(), middle,
        reducedMotion
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ opacity: 0, transform: direction === 1 ? 'translateY(24px) scale(0.96)' : 'scale(1.05)' }, { opacity: 1, transform: 'none' }],
        { duration: reducedMotion ? FADE_MS : LAND_MS, easing: reducedMotion ? 'linear' : EASE_OUT },
      );
      delete root.dataset.diving;
      await landing?.finished.catch(() => undefined);
      landing?.cancel();
      stage.replaceChildren();
      stage.style.display = 'none';
      isBusy.current = false;
    }
  }, [playTransitionSweep, startWarp]);

  return (
    <PortalContext value={dive}>
      {children}
      <div
        ref={stageRef}
        aria-hidden
        data-testid="portal-stage"
        className="fixed inset-0 z-[90] hidden overflow-hidden [perspective:900px]"
      />
    </PortalContext>
  );
}

export function usePortal(): Dive {
  const dive = useContext(PortalContext);
  if (!dive) throw new Error('usePortal must be used inside PortalTransition');
  return dive;
}

/** An internal link that travels through the portal. Never use it for external links: those stay instant. */
export function PortalLink({ href, direction, onClick, ...rest }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string; direction?: WarpDirection }) {
  const dive = usePortal();
  const router = useRouter();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    // Leave "open in new tab" and friends to the browser.
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    dive(e.currentTarget, () => router.push(href), { direction, isReady: () => window.location.pathname === href });
  };

  return <Link href={href} onClick={handleClick} {...rest} />;
}
