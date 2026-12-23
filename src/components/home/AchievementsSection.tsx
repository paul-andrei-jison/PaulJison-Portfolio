'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { AchievementsData, Credential, CredentialCategory } from '@/types';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';
import { cn } from '@/lib/cn';

const FILTERS: ('All' | CredentialCategory)[] = ['All', 'Engineering', 'Frontend', 'Backend', 'AI & Python', 'Cloud'];

function VerifyLink({ credential, className }: { credential: Credential; className?: string }) {
  return (
    <a
      href={credential.verifyUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Verify ${credential.title} on Coursera`}
      className={cn('text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent', className)}
    >
      Verify ↗
    </a>
  );
}

/** Full-size view. A native modal dialog handles focus trapping and Escape. */
function CertificateDialog({ credential, onClose }: { credential: Credential; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <dialog
      ref={ref}
      data-lenis-prevent
      aria-label={credential.title}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="m-auto w-[min(92vw,1040px,108vh)] max-w-none overflow-hidden rounded-xl border border-glass-border bg-surface-solid p-0 text-text-primary backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3 text-[14px]">
        <span className="min-w-0 truncate">{credential.title}</span>
        <span className="flex flex-none items-center gap-5">
          <VerifyLink credential={credential} />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="cursor-pointer text-text-secondary transition-colors hover:text-text-primary"
          >
            Close
          </button>
        </span>
      </div>
      <div className="relative aspect-[22/17]">
        <Image src={credential.image} alt={`${credential.title} certificate`} fill sizes="(min-width: 1130px) 1040px, 92vw" className="object-contain" />
      </div>
    </dialog>
  );
}

export default function AchievementsSection({ achievements }: { achievements: AchievementsData }) {
  const { featured, items } = achievements;
  const { playHoverClick } = useSciFiAudio();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [opened, setOpened] = useState<Credential | null>(null);

  const visible = filter === 'All' ? items : items.filter((item) => item.category === filter);

  return (
    <section id="section-achievements" className="mx-auto max-w-[1160px] px-5 py-24 sm:px-8 lg:py-32">
      <SectionHeading
        index="04"
        label="Credentials"
        title="Certificates"
        subtitle={`One professional certificate and the ${items.length} courses behind it, all verifiable on Coursera.`}
      />

      {/* Professional certificate */}
      <Reveal>
        <SpotlightCard tilt={5} className="grid rounded-xl border border-glass-border bg-[#161D2B]/90 lg:grid-cols-12">
          <button
            type="button"
            onClick={() => setOpened(featured)}
            aria-label={`View ${featured.title} certificate`}
            className="relative aspect-[22/17] cursor-zoom-in border-b border-glass-border lg:col-span-7 lg:border-b-0 lg:border-r"
          >
            <Image src={featured.image} alt="" fill sizes="(min-width: 1160px) 640px, 100vw" className="object-cover" />
          </button>
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-5">
            <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">Professional Certificate</p>
            <h3 className="mb-0 mt-5 font-display text-[clamp(24px,2.8vw,32px)] font-semibold leading-tight tracking-[-0.015em] text-text-primary">
              {featured.title}
            </h3>
            <p className="mb-0 mt-4 text-[15px] leading-[1.7] text-text-secondary">{featured.description}</p>
            <p className="mb-0 mt-8 flex items-center justify-between border-t border-glass-border pt-4 font-mono text-[12px] text-text-secondary">
              <span>{featured.issued}</span>
              <VerifyLink credential={featured} />
            </p>
          </div>
        </SpotlightCard>
      </Reveal>

      {/* Courses */}
      <div className="mb-6 mt-16 flex flex-wrap items-center gap-2" role="group" aria-label="Filter courses">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => { playHoverClick(); setFilter(name); }}
            className={cn(
              'cursor-pointer rounded-md border px-3 py-1.5 font-mono text-[11.5px] transition-colors duration-200',
              filter === name
                ? 'border-accent/50 text-text-primary'
                : 'border-glass-border text-text-secondary hover:border-text-secondary/40 hover:text-text-primary',
            )}
          >
            {name}
          </button>
        ))}
        <span className="ml-auto font-mono text-[11.5px] text-text-muted" aria-live="polite">
          {visible.length} of {items.length}
        </span>
      </div>

      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, i) => (
          <Reveal
            as="li"
            key={item.id}
            delay={(i % 3) * 0.07}
            className="flex gap-4 rounded-lg border border-glass-border bg-[#161D2B]/90 p-4 transition-colors duration-300 hover:border-text-secondary/30"
          >
            <button
              type="button"
              onClick={() => setOpened(item)}
              aria-label={`View ${item.title} certificate`}
              className="relative h-[68px] w-[88px] flex-none cursor-zoom-in overflow-hidden rounded opacity-85 transition-opacity hover:opacity-100"
            >
              <Image src={item.image} alt="" fill sizes="88px" className="object-cover" />
            </button>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <h3 className="m-0 text-[14px] font-medium leading-snug text-text-primary">{item.title}</h3>
              <p className="m-0 flex justify-between gap-3 font-mono text-[11px] text-text-muted">
                <span>{item.issued}</span>
                <VerifyLink credential={item} />
              </p>
            </div>
          </Reveal>
        ))}
      </ul>

      {opened && <CertificateDialog credential={opened} onClose={() => setOpened(null)} />}
    </section>
  );
}
