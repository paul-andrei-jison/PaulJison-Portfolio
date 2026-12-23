'use client';
import { useCallback, useEffect, useRef } from 'react';
import type { Project } from '@/types';
import ImageWithFallback from '@/components/ui/ImageWithFallback';
import { PortalLink, usePortal } from '@/components/ui/PortalTransition';
import SpotlightCard from '@/components/ui/SpotlightCard';
import { useDimension, type Dimension } from '@/context/DimensionContext';
import { DIMENSIONS } from '@/data/dimensions';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';
import { scrollToSection } from '@/lib/smoothScroll';

const CARD_CLASS = 'rounded-xl border border-glass-border bg-[#161D2B]/90';
const LINK_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center text-text-primary underline decoration-white/20 underline-offset-[6px] transition-colors hover:decoration-white';
const HEADING_CLASS = 'm-0 font-display font-semibold leading-tight tracking-[-0.02em] text-text-primary';

function Tags({ tags }: { tags: string[] }) {
  return (
    <ul className="m-0 mt-6 flex list-none flex-wrap gap-2 p-0 font-mono text-[11px] text-text-secondary">
      {tags.map((tag) => <li key={tag} className="rounded border border-glass-border px-2 py-1">{tag}</li>)}
    </ul>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const { playHoverClick } = useSciFiAudio();
  const href = `/projects/${project.id}`;

  return (
    <SpotlightCard tilt={4} onMouseEnter={playHoverClick} className={CARD_CLASS}>
      <article className="grid lg:grid-cols-2">
        <PortalLink
          href={href}
          aria-label={`${project.kicker} case study`}
          className="relative block aspect-[16/9] overflow-hidden border-b border-glass-border lg:aspect-auto lg:min-h-[400px] lg:border-b-0 lg:border-r"
        >
          <ImageWithFallback
            src={project.cover ?? project.images[0]?.src}
            alt=""
            fill
            sizes="(min-width: 1160px) 550px, (min-width: 1024px) 48vw, 100vw"
            placeholder={project.kicker}
            className="object-cover"
          />
        </PortalLink>
        <div className="p-6 sm:p-10">
          {project.dateAdded && <p className="mb-4 mt-0 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">{project.dateAdded}</p>}
          <h3 className={`${HEADING_CLASS} text-[clamp(26px,3.2vw,36px)]`}>{project.kicker}</h3>
          <p className="mb-0 mt-1.5 text-[15px] text-text-secondary">{project.title}</p>
          <p className="mb-0 mt-5 text-[15.5px] leading-[1.75] text-text-secondary">{project.description}</p>
          <Tags tags={project.tags} />
          <div className="mt-6 flex flex-wrap gap-x-7 text-[14px] font-medium">
            <PortalLink href={href} className={LINK_CLASS}>Case study →</PortalLink>
            {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Live site ↗</a>}
            {project.githubUrl && <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>GitHub ↗</a>}
          </div>
        </div>
      </article>
    </SpotlightCard>
  );
}

function MachineLearningExtras({ onTryChat }: { onTryChat: (origin: Element) => void }) {
  const { playHoverClick } = useSciFiAudio();
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <SpotlightCard tilt={6} onMouseEnter={playHoverClick} className={CARD_CLASS}>
        <article className="p-6 sm:p-8">
          <h3 className={`${HEADING_CLASS} text-[24px]`}>In-Browser AI Engine</h3>
          <p className="mb-0 mt-3 text-[15px] leading-[1.7] text-text-secondary">
            The chat on this site&apos;s home page. A language model runs in a Web Worker on your own device, so the page stays responsive and your questions never reach a server.
          </p>
          <Tags tags={['Transformers.js', 'Web Worker', 'flan-t5-base']} />
          <button type="button" onClick={(e) => onTryChat(e.currentTarget)} className={`${LINK_CLASS} mt-5 text-[14px] font-medium`}>
            Ask it something →
          </button>
        </article>
      </SpotlightCard>
      <article className="rounded-xl border border-dashed border-text-muted/40 bg-page-bg/85 p-6 sm:p-8">
        <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-accent-soft">In progress</p>
        <h3 className={`${HEADING_CLASS} mt-4 text-[24px]`}>Linear Regression &amp; Foundations</h3>
        <p className="mb-0 mt-3 text-[15px] leading-[1.7] text-text-secondary">
          Working through the fundamentals of machine learning, starting with linear regression.
        </p>
      </article>
    </div>
  );
}

interface Props { dimension: Exclude<Dimension, 'home'>; projects: Project[]; }

export default function DimensionView({ dimension, projects }: Props) {
  const { title, shortTitle, subtitle, projectIds } = DIMENSIONS[dimension];
  const { exitDimension } = useDimension();
  const dive = usePortal();
  const exitRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const leave = useCallback((origin: Element, onArrive: () => void) => {
    dive(origin, exitDimension, {
      direction: -1,
      isReady: () => !document.querySelector('[data-dimension-view]'),
      onArrive,
    });
  }, [dive, exitDimension]);

  const exitToProjects = useCallback((origin: Element) => {
    leave(origin, () => {
      // Already there, unless the visitor came back from a case study.
      const rect = document.getElementById('section-projects')?.getBoundingClientRect();
      if (rect && (rect.bottom < 200 || rect.top > window.innerHeight - 200)) scrollToSection('section-projects', { immediate: true });
    });
  }, [leave]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && exitRef.current) exitToProjects(exitRef.current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitToProjects]);

  // Move keyboard focus in, and hand it back to the card's button on the way out.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      document.querySelector<HTMLElement>(`[data-dimension-cta="${dimension}"]`)?.focus({ preventScroll: true });
    };
  }, [dimension]);

  return (
    <div data-portal-layer data-dimension-view className="fixed inset-0 z-40 bg-[#0F141E]/40">
      <div data-lenis-prevent className="h-full overflow-y-auto overflow-x-hidden overscroll-contain">
        <main className="mx-auto max-w-[1160px] px-5 pb-20 pt-28 sm:px-8 sm:pt-32">
          {/* Dims the scene behind the text, so lines never cross it at full strength. */}
          <div className="relative mb-10 w-fit before:absolute before:-inset-x-5 before:-inset-y-10 sm:before:-inset-x-8 lg:before:-inset-x-16 before:-z-10 before:bg-[radial-gradient(closest-side,#0F141E_45%,transparent)]">
            <h2 ref={headingRef} tabIndex={-1} className={`${HEADING_CLASS} text-[clamp(32px,5vw,56px)] outline-none`}>{title}</h2>
            <p className="mb-0 mt-4 max-w-xl text-[16px] leading-relaxed text-text-secondary">{subtitle}</p>
          </div>
          <div className="flex flex-col gap-6">
            {projects.filter((project) => projectIds.includes(project.id)).map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
          {dimension === 'ml' && (
            <MachineLearningExtras onTryChat={(origin) => leave(origin, () => scrollToSection('section-home', { immediate: true }))} />
          )}
        </main>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-4 font-mono text-[11px] tracking-[0.1em] sm:px-6 sm:pt-6">
        <button
          ref={exitRef}
          type="button"
          onClick={(e) => exitToProjects(e.currentTarget)}
          className="pointer-events-auto h-11 shrink-0 cursor-pointer rounded-lg border border-glass-border bg-surface-solid px-4 text-text-primary transition-colors hover:border-cyan/60"
        >
          <span aria-hidden>← </span>EXIT DIMENSION
        </button>
        <span className="flex h-11 min-w-0 items-center gap-2.5 rounded-lg border border-glass-border bg-surface-solid px-4 uppercase text-text-secondary">
          <span className="size-1.5 shrink-0 rounded-full bg-cyan" aria-hidden />
          <span className="sm:hidden">{shortTitle}</span>
          <span className="hidden sm:inline">{title}</span>
        </span>
      </div>
    </div>
  );
}
