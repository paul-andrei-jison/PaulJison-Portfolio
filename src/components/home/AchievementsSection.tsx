'use client';
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import Image from 'next/image';
import {
  animate,
  backOut,
  clamp,
  cubicBezier,
  easeInOut,
  mix,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
  wrap,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'framer-motion';
import type { AchievementsData, Credential } from '@/types';
import CertificateDialog, { VerifyLink } from '@/components/home/CertificateDialog';
import SectionHeading from '@/components/ui/SectionHeading';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';
import { cn } from '@/lib/cn';

/** Drag distance, in pixels, that turns the deck by one card. */
const DRAG_PER_CARD = 180;
const DECK_SPRING = { type: 'spring', stiffness: 110, damping: 19 } as const;
const HOVER_SPRING = { stiffness: 260, damping: 24 };
const HOVER_LIFT = 60;
const HOVER_TILT = 14;

/** Auto-rotation, in drag pixels per second, and how long it waits after the visitor lets go. */
const DRIFT_SPEED = 45;
const DRIFT_RESUME_MS = 2500;

/*
 * The entrance runs on one clock, in seconds:
 *   0 → 0.96     cards fly in from the corners and form an X
 *   → 1.4        the X holds
 *   1.4 → 2.1    the X winds up into a ring facing the viewer
 *   2.7 → 4.4    the spinning ring tips flat and widens into the carousel
 */
const ENTER_TIME = 0.75;
const ENTER_STAGGER = 0.07;
const VORTEX_AT = 1.4;
const VORTEX_FORM_TIME = 0.7;
const LANDING_AT = 2.7;
const END = 4.4;
const VORTEX_TURNS = 2;
const spinEase = cubicBezier(0.4, 0, 0.25, 1);

const CARDS_PER_CORNER = 4;

/** Light trails on the mandala: colour and starting angle. */
const STREAKS = [
  { color: '#38BDF8', turn: 0 },
  { color: '#10B981', turn: 120 },
  { color: '#818CF8', turn: 240 },
];
/** Invisible, but still drawn, so the GPU prepares the mandala before its big moment. */
const WARM_OPACITY = 0.01;

const DESKTOP = { width: 370, gap: 26, flightScale: 0.5, orbitScale: 0.36, mandala: 900, mandalaDrop: 60 };
const MOBILE = { width: 250, gap: 18, flightScale: 0.42, orbitScale: 0.26, mandala: 420, mandalaDrop: 56 };
const MOBILE_QUERY = '(max-width: 767px)';

type DeckCard = Credential & { id: string; category: string };
type Phase = 'waiting' | 'flying' | 'ready';

/** Everything the cards share. Motion values, so a frame never re-renders React. */
interface Stage {
  clock: MotionValue<number>;
  deckX: MotionValue<number>;
  /** Half the viewport, and how far its centre sits below the deck's centre. */
  halfWidth: MotionValue<number>;
  halfHeight: MotionValue<number>;
  shiftY: MotionValue<number>;
  orbitRadius: MotionValue<number>;
  /** Fades the old deck out before a replay. */
  veil: MotionValue<number>;
}

const progress = (time: number, start: number, duration: number) => clamp(0, 1, (time - start) / duration);
const toRadians = (degrees: number) => degrees * (Math.PI / 180);

function subscribeMobile(callback: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

const useIsMobile = () =>
  useSyncExternalStore(subscribeMobile, () => window.matchMedia(MOBILE_QUERY).matches, () => false);

interface CardProps {
  card: DeckCard;
  index: number;
  total: number;
  stage: Stage;
  isFlying: boolean;
  isMobile: boolean;
  /** Index of the hovered card, or null. */
  hovered: number | null;
  onHover: (index: number | null) => void;
  onOpen: (card: DeckCard) => void;
  onFocusCard: (index: number) => void;
  onBlurCard: () => void;
}

const DeckCardView = memo(function DeckCardView({
  card, index, total, stage, isFlying, isMobile, hovered, onHover, onOpen, onFocusCard, onBlurCard,
}: CardProps) {
  const { clock, deckX, halfWidth, halfHeight, shiftY, orbitRadius, veil } = stage;
  const reducedMotion = useReducedMotion();
  const isHovered = hovered === index;

  const lift = useSpring(0, HOVER_SPRING);
  const light = useSpring(1, HOVER_SPRING);
  const tiltX = useSpring(0, HOVER_SPRING);
  const tiltY = useSpring(0, HOVER_SPRING);

  useEffect(() => {
    lift.set(isHovered ? 1 : 0);
    light.set(hovered === null || isHovered ? 1 : 0.35);
    if (!isHovered) { tiltX.set(0); tiltY.set(0); }
  }, [hovered, isHovered, lift, light, tiltX, tiltY]);

  const { width, gap, flightScale, orbitScale } = isMobile ? MOBILE : DESKTOP;
  const step = 360 / total;
  const deckRadius = (width + gap) / 2 / Math.tan(toRadians(step / 2));

  /** Signed distance from the front of the deck, in cards. */
  const offset = useTransform(deckX, (x) => wrap(-total / 2, total / 2, index + x / DRAG_PER_CARD));

  const transform = useTransform(() => {
    const time = clock.get();
    const spin = deckX.get() / DRAG_PER_CARD;
    const degrees = offset.get() * step;
    const angle = toRadians(degrees);
    const land = easeInOut(progress(time, LANDING_AT, END - LANDING_AT));

    // The ring. It starts upright, facing the viewer, and tips over until it lies flat as the carousel.
    const tip = land * (Math.PI / 2);
    const radius = mix(orbitRadius.get(), deckRadius, land * land);
    let x = Math.sin(angle) * radius;
    let y = Math.cos(angle) * radius * Math.cos(tip);
    let z = (Math.cos(angle) - 1) * radius * Math.sin(tip);
    let scale = mix(orbitScale, 1, land);
    let rotateZ = 0;

    const vortex = easeInOut(progress(time, VORTEX_AT, VORTEX_FORM_TIME));
    if (vortex < 1) {
      // The X: four cards on each half-diagonal of the viewport, blended into the ring in polar
      // coordinates so they swirl into place.
      const slot = index % CARDS_PER_CORNER;
      const corner = Math.floor(index / CARDS_PER_CORNER);
      const sideX = corner < 2 ? 1 : -1;
      const sideY = corner === 0 || corner === 3 ? 1 : -1;
      const reach = 0.28 + slot * 0.23;
      const armX = sideX * reach * (halfWidth.get() - width * flightScale * 0.5);
      const armY = sideY * reach * (halfHeight.get() - width * flightScale * 0.45);

      const slotAngle = toRadians((index + 0.5) * step);
      const armAngle = Math.atan2(armX, armY);
      const gapAngle = Math.atan2(Math.sin(slotAngle - armAngle), Math.cos(slotAngle - armAngle));
      const spun = armAngle + gapAngle * vortex + toRadians((spin - 0.5) * step);
      const distance = mix(Math.hypot(armX, armY), orbitRadius.get(), vortex);

      // Outer cards land first; the overshoot gives the X its snap.
      const enter = backOut(progress(time, (CARDS_PER_CORNER - 1 - slot) * ENTER_STAGGER, ENTER_TIME));
      const away = 1 - enter;
      x = Math.sin(spun) * distance + sideX * away * halfWidth.get() * 1.3;
      y = Math.cos(spun) * distance + sideY * away * halfHeight.get() * 1.3 + shiftY.get() * (1 - vortex);
      z = 0;
      scale = mix(flightScale, orbitScale, vortex);
      rotateZ = sideX * sideY * (14 + away * 50) * (1 - vortex);
    }

    z += lift.get() * HOVER_LIFT;
    const rotateY = degrees * land * land + tiltY.get();
    return `translate(-50%, -50%) translate3d(${x}px, ${y}px, ${z}px) rotateX(${tiltX.get()}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`;
  });

  const opacity = useTransform(() => {
    const time = clock.get();
    const distance = Math.abs(offset.get());
    const land = progress(time, LANDING_AT, END - LANDING_AT);
    const inDeck = 1 - clamp(0, 0.85, (distance - 1.5) * 0.35);
    // The far side of the ring fades out early: those cards turn their backs as it tips.
    const farSide = clamp(0, 1, (distance - total / 4) / 2) * clamp(0, 1, land * 4);
    return progress(time, 0, 0.15) * mix(1, inDeck, land) * (1 - farSide) * light.get() * veil.get();
  });

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    tiltX.set((0.5 - (e.clientY - rect.top) / rect.height) * HOVER_TILT);
    tiltY.set(((e.clientX - rect.left) / rect.width - 0.5) * HOVER_TILT);
  };

  return (
    <motion.button
      type="button"
      data-cursor="card"
      aria-label={`View ${card.title} certificate`}
      style={{ transform, opacity, width }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(index); }}
      onPointerLeave={() => onHover(null)}
      onPointerMove={handleMove}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onFocusCard(index); }}
      onBlur={onBlurCard}
      onClick={() => onOpen(card)}
      className={cn(
        'absolute left-1/2 top-1/2 aspect-[22/17] cursor-pointer overflow-hidden rounded-xl border bg-surface-solid backface-hidden',
        'transition-[border-color,box-shadow] duration-300',
        isHovered || isFlying
          ? 'border-cyan shadow-[0_0_50px_rgba(56,189,248,0.45)]'
          : index === 0 ? 'border-cyan/50 shadow-[0_0_40px_rgba(56,189,248,0.18)]' : 'border-glass-border shadow-[0_20px_50px_rgba(5,8,14,0.5)]',
      )}
    >
      <Image src={card.image} alt="" fill sizes="(max-width: 767px) 250px, 370px" draggable={false} className="pointer-events-none select-none object-cover" />
    </motion.button>
  );
});

/** The energy ring behind the cards. It turns with the deck and ends up as a halo beneath it. */
function Mandala({ stage, total, isMobile }: { stage: Stage; total: number; isMobile: boolean }) {
  const { clock, deckX, orbitRadius, veil } = stage;
  const { mandala: size, mandalaDrop } = isMobile ? MOBILE : DESKTOP;

  const transform = useTransform(() => {
    const time = clock.get();
    const open = easeInOut(progress(time, VORTEX_AT - 0.25, VORTEX_FORM_TIME));
    const land = easeInOut(progress(time, LANDING_AT, END - LANDING_AT));
    // The artwork's outer rim sits at 44% of its size; keep it just outside the orbiting cards.
    const orbitSize = (orbitRadius.get() * 1.28) / 0.44 / size;
    const scale = mix(orbitSize * mix(0.4, 1, open), 1.3, land);
    return `translate(-50%, -50%) translateY(${land * mandalaDrop}px) perspective(1400px) rotateX(${land * 81}deg) scale(${scale})`;
  });
  const opacity = useTransform(() => {
    const time = clock.get();
    const land = progress(time, LANDING_AT, END - LANDING_AT);
    return Math.max(WARM_OPACITY, progress(time, VORTEX_AT - 0.25, 0.5) * mix(1, 0.6, land) * veil.get());
  });
  const rotate = useTransform(deckX, (x) => (-x / DRAG_PER_CARD) * (360 / total));
  const streakRotate = useTransform(deckX, (x) => (-x / DRAG_PER_CARD) * (360 / total) * 2);
  const streakOpacity = useTransform(clock, (time) =>
    Math.max(time < VORTEX_AT ? WARM_OPACITY : 0, progress(time, VORTEX_AT, 0.4) * (1 - progress(time, LANDING_AT, 0.9))));

  return (
    <motion.div
      aria-hidden
      data-testid="mandala"
      style={{ transform, opacity, width: size, height: size }}
      className="pointer-events-none absolute left-1/2 top-1/2"
    >
      <motion.div style={{ rotate }} className="absolute inset-0">
        <Image src="/assets/energy-mandala.webp" alt="" fill sizes="(max-width: 767px) 420px, 900px" className="object-contain" />
      </motion.div>
      {/* Light trails sweeping round the ring during the vortex */}
      <motion.svg viewBox="-50 -50 100 100" fill="none" style={{ rotate: streakRotate, opacity: streakOpacity }} className="absolute inset-0">
        {STREAKS.map(({ color, turn }) => (
          <g key={color} transform={`rotate(${turn})`} stroke={color} strokeLinecap="round">
            <path d="M39 0 A39 39 0 0 1 0 39" strokeWidth="0.5" opacity="0.5" />
            <path d="M39 0 A39 39 0 0 1 19.5 33.77" strokeWidth="0.9" opacity="0.7" />
            <path d="M39 0 A39 39 0 0 1 33.77 19.5" strokeWidth="1.5" />
          </g>
        ))}
      </motion.svg>
    </motion.div>
  );
}

function DeckButton({ label, direction, onClick }: { label: string; direction: -1 | 1; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      aria-label={direction < 0 ? 'Previous certificate' : 'Next certificate'}
      onClick={onClick}
      whileHover={{ scale: 1.08, x: direction * 5 }}
      whileTap={{ scale: 0.9, x: direction * 10 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
      className="pointer-events-auto flex h-12 cursor-pointer items-center gap-2.5 rounded-full border border-cyan/40 bg-surface-solid/90 px-5 font-mono text-[11px] tracking-[0.16em] text-text-primary shadow-[0_0_24px_rgba(56,189,248,0.18)] transition-[border-color,box-shadow] duration-300 hover:border-cyan hover:shadow-[0_0_36px_rgba(56,189,248,0.5)]"
    >
      {direction < 0 && <span className="text-cyan" aria-hidden>←</span>}
      {label}
      {direction > 0 && <span className="text-cyan" aria-hidden>→</span>}
    </motion.button>
  );
}

export default function AchievementsSection({ achievements }: { achievements: AchievementsData }) {
  const { featured, items } = achievements;
  const cards: DeckCard[] = [{ ...featured, id: 'featured', category: 'Professional Certificate' }, ...items];
  const total = cards.length;
  const lap = total * DRAG_PER_CARD;

  const { playMechanicalClick, playTransitionSweep } = useSciFiAudio();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobile();
  const [phase, setPhase] = useState<Phase>('waiting');
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [opened, setOpened] = useState<DeckCard | null>(null);
  const isReady = phase === 'ready';
  const isFlying = phase === 'flying';

  const sectionRef = useRef<HTMLElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const inView = useInView(deckRef, { amount: 0.6 });

  /** Drag offset in pixels. Negative values turn the deck towards later cards. */
  const deckX = useMotionValue(0);
  const clock = useMotionValue(0);
  const halfWidth = useMotionValue(0);
  const halfHeight = useMotionValue(0);
  const shiftY = useMotionValue(0);
  const orbitRadius = useMotionValue(300);
  const veil = useMotionValue(1);
  // Motion values never change identity, so one object keeps the memoised cards from re-rendering.
  const [stage] = useState<Stage>(() => ({ clock, deckX, halfWidth, halfHeight, shiftY, orbitRadius, veil }));

  const flight = useRef<AnimationPlaybackControls | null>(null);
  const frontCard = useRef(0);
  /** The card the deck is heading for. Unbounded; wraps around `total`. */
  const target = useRef(0);
  const wasDragged = useRef(false);
  /** Auto-rotation waits until this time (performance.now). */
  const driftAt = useRef(0);

  const holdDrift = useCallback((ms: number) => { driftAt.current = performance.now() + ms; }, []);

  const finish = useCallback(() => {
    flight.current?.stop();
    flight.current = null;
    clock.set(END);
    deckX.set(0);
    target.current = 0;
    frontCard.current = 0;
    holdDrift(1500);
    setActive(0);
    setPhase('ready');
  }, [clock, deckX, holdDrift]);

  const play = useCallback(() => {
    const deck = deckRef.current;
    if (!deck) return;
    const startX = (VORTEX_TURNS * total + 0.5) * DRAG_PER_CARD;

    /** Follows scrolling, so the X stays centred on the screen. False once the deck is off screen. */
    const measure = () => {
      const rect = deck.getBoundingClientRect();
      halfWidth.set(rect.width / 2);
      halfHeight.set(window.innerHeight / 2);
      shiftY.set(window.innerHeight / 2 - (rect.top + rect.height / 2));
      orbitRadius.set(Math.min(rect.width * 0.34, window.innerHeight * 0.33, 320));
      return rect.bottom > 0 && rect.top < window.innerHeight;
    };

    flight.current?.stop();
    deckX.stop();
    measure();
    clock.set(0);
    deckX.set(startX);
    veil.set(1);
    setHovered(null);
    setPhase('flying');
    playTransitionSweep();

    let hasSpun = false;
    flight.current = animate(clock, END, {
      duration: END,
      ease: 'linear',
      onUpdate: (time) => {
        if (!measure()) { finish(); return; }
        deckX.set(startX * (1 - spinEase(progress(time, VORTEX_AT, END - VORTEX_AT))));
        if (!hasSpun && time >= VORTEX_AT) { hasSpun = true; playTransitionSweep(); }
      },
      onComplete: finish,
    });
  }, [clock, deckX, finish, halfHeight, halfWidth, orbitRadius, playTransitionSweep, shiftY, total, veil]);

  // Plays once the deck has stayed in view for a moment, so a nav jump past it doesn't use it up.
  useEffect(() => {
    if (phase !== 'waiting' || !(reducedMotion || inView)) return;
    let isCancelled = false;
    const timer = setTimeout(async () => {
      if (reducedMotion) { finish(); return; }
      // Decode the artwork first: doing it mid-flight drops frames. Slow connections don't wait forever.
      const images = Array.from(sectionRef.current?.querySelectorAll('img') ?? []);
      await Promise.race([
        Promise.allSettled(images.map((image) => image.decode())),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      if (!isCancelled) play();
    }, reducedMotion ? 0 : 180);
    return () => { isCancelled = true; clearTimeout(timer); };
  }, [phase, reducedMotion, inView, finish, play]);

  useEffect(() => () => flight.current?.stop(), []);

  const replay = () => {
    if (!isReady) return;
    animate(veil, 0, { duration: 0.25, onComplete: play });
  };

  useMotionValueEvent(deckX, 'change', (x) => {
    if (flight.current) return;
    const front = wrap(0, total, Math.round(-x / DRAG_PER_CARD));
    if (front === frontCard.current) return;
    frontCard.current = front;
    setActive(front);
    // Silent while drifting on its own.
    if (performance.now() < driftAt.current) playMechanicalClick();
  });

  const canDrift = isReady && inView && hovered === null && !isReading && !isPaused && !opened && !reducedMotion;
  useAnimationFrame((_, delta) => {
    if (!canDrift || performance.now() < driftAt.current) return;
    deckX.set(deckX.get() - (DRIFT_SPEED * Math.min(delta, 50)) / 1000);
  });

  const spinTo = useCallback((position: number) => {
    target.current = position;
    if (reducedMotion) deckX.set(-position * DRAG_PER_CARD);
    else animate(deckX, -position * DRAG_PER_CARD, DECK_SPRING);
  }, [deckX, reducedMotion]);

  /** Where the deck is heading, or where it has drifted to. */
  const currentPosition = useCallback(
    () => (performance.now() < driftAt.current ? target.current : Math.round(-deckX.get() / DRAG_PER_CARD)),
    [deckX],
  );

  const stepBy = (direction: -1 | 1) => {
    const position = currentPosition();
    holdDrift(DRIFT_RESUME_MS);
    spinTo(position + direction);
  };

  // Every lap looks the same, so rebase before each drag to stay clear of the drag limits.
  const handlePointerDown = () => {
    wasDragged.current = false;
    holdDrift(Infinity);
    deckX.stop();
    deckX.set(wrap(-lap / 2, lap / 2, deckX.get()));
    target.current = Math.round(-deckX.get() / DRAG_PER_CARD);
  };

  const handleRelease = () => {
    holdDrift(DRIFT_RESUME_MS);
    if (!wasDragged.current) spinTo(target.current);
  };

  const snapToCard = (x: number) => {
    target.current = Math.round(-x / DRAG_PER_CARD);
    return -target.current * DRAG_PER_CARD;
  };

  const openCard = useCallback((card: DeckCard) => {
    if (!wasDragged.current) setOpened(card);
  }, []);

  const focusCard = useCallback((index: number) => {
    const position = currentPosition();
    holdDrift(Infinity);
    spinTo(position + wrap(-total / 2, total / 2, index - position));
  }, [currentPosition, holdDrift, spinTo, total]);

  const blurCard = useCallback(() => holdDrift(DRIFT_RESUME_MS), [holdDrift]);

  const current = cards[active];
  const fade = cn('transition-opacity duration-500', !isReady && 'opacity-0');

  return (
    // Lifted over the neighbouring sections during the flight, when cards cover the whole screen.
    <section ref={sectionRef} id="section-achievements" className={cn('relative overflow-x-clip pb-20 pt-14', isFlying && 'pointer-events-none z-40')}>
      <div className="relative z-10 mx-auto max-w-[1160px] px-5 sm:px-8">
        <SectionHeading
          index="04"
          label="Credentials"
          title="Certificates"
          subtitle={`One professional certificate and the ${items.length} courses behind it. Drag to spin the deck.`}
        />
        <button
            type="button"
            onClick={replay}
            inert={!isReady}
            className={cn('absolute -top-3.5 right-2 h-11 motion-reduce:hidden cursor-pointer px-3 font-mono text-[11px] text-text-muted hover:text-cyan sm:right-5', fade)}
          >
            <span aria-hidden>↻ </span>Replay animation
          </button>
      </div>

      <div className={cn('relative -mt-8 sm:-mt-12', isFlying && 'z-20')}>
        <Mandala stage={stage} total={total} isMobile={isMobile} />
        <motion.div
          ref={deckRef}
          data-testid="deck"
          data-phase={phase}
          drag={isReady ? 'x' : false}
          _dragX={deckX}
          dragConstraints={{ left: -3000, right: 3000 }}
          dragTransition={{ power: 0.35, timeConstant: 260, modifyTarget: snapToCard }}
          onPointerDownCapture={handlePointerDown}
          onPointerUp={handleRelease}
          onPointerCancel={handleRelease}
          onDragStart={() => { wasDragged.current = true; }}
          // Cleared after the click that ends the drag, which must not open a card.
          onDragEnd={() => {
            holdDrift(DRIFT_RESUME_MS);
            setTimeout(() => { wasDragged.current = false; }, 50);
          }}
          inert={!isReady}
          className="relative h-[330px] cursor-grab select-none [perspective:1400px] active:cursor-grabbing sm:h-[400px]"
        >
          <div className="absolute inset-0 transform-3d [transform:rotateX(-5deg)]">
            {cards.map((card, index) => (
              <DeckCardView
                key={card.id}
                card={card}
                index={index}
                total={total}
                stage={stage}
                isFlying={isFlying}
                isMobile={isMobile}
                hovered={hovered}
                onHover={setHovered}
                onOpen={openCard}
                onFocusCard={focusCard}
                onBlurCard={blurCard}
              />
            ))}
          </div>
        </motion.div>

        <div
          inert={!isReady}
          className={cn('pointer-events-none relative z-10 mx-auto flex max-w-[1360px] justify-between px-5 sm:px-8 lg:absolute lg:inset-x-0 lg:top-1/2 lg:-translate-y-1/2', fade)}
        >
          <DeckButton label="PREV" direction={-1} onClick={() => stepBy(-1)} />
          <DeckButton label="NEXT" direction={1} onClick={() => stepBy(1)} />
        </div>
      </div>

      {/* Details of the front card. The deck waits while someone reads or uses the link. */}
      <div
        inert={!isReady}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setIsReading(true); }}
        onPointerLeave={() => setIsReading(false)}
        onFocus={() => setIsReading(true)}
        onBlur={() => setIsReading(false)}
        className={cn('relative z-10 mx-auto mt-4 min-h-[230px] max-w-[760px] px-5 text-center sm:mt-0', fade)}
      >
        <p className="m-0 font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
          <span className="text-cyan">{String(active + 1).padStart(2, '0')}</span> / {total} · {current.category}
        </p>
        <h3 className="mb-0 mt-3 font-display text-[clamp(20px,2.6vw,28px)] font-semibold leading-tight tracking-[-0.015em] text-text-primary">
          {current.title}
        </h3>
        {active === 0 && <p className="mb-0 mt-3 text-[14.5px] leading-relaxed text-text-secondary">{featured.description}</p>}
        <p className="mb-0 mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-[12px] text-text-secondary">
          <span>{current.issued}</span>
          <VerifyLink credential={current} />
        </p>
        <button
            type="button"
            onClick={() => setIsPaused((paused) => !paused)}
            className="mt-1 h-11 motion-reduce:hidden cursor-pointer px-3 font-mono text-[11px] text-text-muted transition-colors hover:text-cyan"
          >
            {isPaused ? 'Resume rotation' : 'Pause rotation'}
          </button>
      </div>

      {opened && <CertificateDialog credential={opened} onClose={() => setOpened(null)} />}
    </section>
  );
}
