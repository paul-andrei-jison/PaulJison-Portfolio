'use client';
import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion';
import type { SiteConfig } from '@/types';
import { usePortal } from '@/components/ui/PortalTransition';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { useDimension } from '@/context/DimensionContext';
import { DIMENSIONS } from '@/data/dimensions';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';

const TILT = 12;
const SPRING = { stiffness: 170, damping: 20, mass: 0.6 };

/** A plane that rises off the card on hover. Flat at rest, so text stays pixel-sharp. */
function Plane({ depth, lift, className, children }: { depth: number; lift: MotionValue<number>; className?: string; children?: ReactNode }) {
  const z = useTransform(lift, (value) => value * depth);
  return <motion.div style={{ z }} className={className}>{children}</motion.div>;
}

function PortalCard({ dimension }: { dimension: keyof typeof DIMENSIONS }) {
  const { num, title, subtitle, cover, meta, rim } = DIMENSIONS[dimension];
  const { enterDimension } = useDimension();
  const { playHoverClick } = useSciFiAudio();
  const dive = usePortal();
  const reducedMotion = useReducedMotion();
  const ctaRef = useRef<HTMLButtonElement>(null);

  const rotateX = useSpring(0, SPRING);
  const rotateY = useSpring(0, SPRING);
  const lift = useSpring(0, SPRING);

  // Measured on the untilted wrapper, so the tilt doesn't feed back into itself.
  const handleMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    rotateX.set((0.5 - (e.clientY - rect.top) / rect.height) * TILT);
    rotateY.set(((e.clientX - rect.left) / rect.width - 0.5) * TILT);
    lift.set(1);
  };
  const handleLeave = () => { rotateX.set(0); rotateY.set(0); lift.set(0); };

  return (
    // The whole card is clickable; the button inside is what keyboards and screen readers use.
    <article
      data-cursor="card"
      data-portal={dimension}
      style={{ '--rim': rim[0], '--rim-2': rim[1] } as CSSProperties}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onMouseEnter={playHoverClick}
      onClick={() => { if (ctaRef.current) dive(ctaRef.current, () => enterDimension(dimension)); }}
      className="group h-full cursor-pointer [perspective:1200px]"
    >
      <motion.div style={{ rotateX, rotateY }} className="relative flex h-full flex-col transform-3d">
        {/* Back plane: the card body */}
        <div className="absolute inset-0 rounded-2xl border border-glass-border bg-surface-solid/95" />
        <div className="absolute inset-0 rounded-2xl border border-(--rim) opacity-25 shadow-[0_0_50px_-8px_var(--rim)] transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100" />

        <Plane depth={14} lift={lift} className="relative m-3 mb-0 transform-3d">
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-(--rim)/40">
            <Image src={cover} alt="" fill sizes="(min-width: 1160px) 530px, (min-width: 1024px) 46vw, 92vw" className="object-cover" />
            {/* Rim light from two corners */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,var(--rim),transparent_55%),radial-gradient(ellipse_at_100%_100%,var(--rim-2),transparent_50%)] opacity-35 transition-opacity duration-300 group-hover:opacity-55" />
            <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-surface-solid to-transparent" />
          </div>
        </Plane>

        {/* A thin frame floating in front of the picture */}
        <Plane depth={42} lift={lift} className="pointer-events-none absolute inset-x-8 top-8 aspect-[16/9] rounded-lg border border-(--rim-2)/30" />

        <div className="relative -mt-14 flex flex-1 flex-col px-7 pb-7 transform-3d sm:px-10 sm:pb-9">
          <Plane depth={58} lift={lift}>
            <h3 className="m-0 font-display text-[clamp(26px,3.2vw,38px)] font-semibold leading-tight tracking-[-0.02em] text-text-primary">
              <span className="mb-2 block font-mono text-[12px] font-normal tracking-[0.14em] text-(--rim)">{num} {'//'}</span>
              {title}
            </h3>
          </Plane>
          <Plane depth={26} lift={lift}>
            <p className="mb-0 mt-3 text-[15.5px] leading-relaxed text-text-secondary">{subtitle}</p>
            <p className="mb-0 mt-5 font-mono text-[11px] leading-relaxed tracking-[0.08em] text-text-muted">{meta}</p>
          </Plane>
          <Plane depth={46} lift={lift} className="mt-auto pt-7">
            <button
              ref={ctaRef}
              type="button"
              data-dimension-cta={dimension}
              aria-label={`Enter the ${title} dimension`}
              className="h-12 w-full cursor-pointer rounded-lg border border-(--rim)/60 bg-page-bg font-mono text-[12px] tracking-[0.14em] text-text-primary transition-colors duration-300 group-hover:border-(--rim) sm:w-auto sm:px-7"
            >
              ENTER DIMENSION <span className="text-(--rim)" aria-hidden>→</span>
            </button>
          </Plane>
        </div>
      </motion.div>
    </article>
  );
}

export default function ProjectsSection({ config }: { config: SiteConfig }) {
  return (
    <section id="section-projects" className="mx-auto max-w-[1160px] px-5 py-24 sm:px-8 lg:py-32">
      <SectionHeading index="02" label="Systems" title="Featured projects" subtitle={config.projectsSubtitle} />
      <div className="grid gap-8 lg:grid-cols-2">
        <Reveal><PortalCard dimension="ml" /></Reveal>
        <Reveal delay={0.1}><PortalCard dimension="swe" /></Reveal>
      </div>
    </section>
  );
}
