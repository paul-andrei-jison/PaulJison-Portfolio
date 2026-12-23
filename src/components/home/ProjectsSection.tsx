'use client';
import Link from 'next/link';
import type { Project, SiteConfig } from '@/types';
import ImageWithFallback from '@/components/ui/ImageWithFallback';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';

interface Props { projects: Project[]; config: SiteConfig; }

const LINK_CLASS =
  'text-text-primary underline decoration-white/20 underline-offset-[6px] transition-colors hover:decoration-white';

function ProjectCard({ project }: { project: Project }) {
  const { playHoverClick } = useSciFiAudio();
  const href = `/projects/${project.id}`;

  return (
    <article>
      <SpotlightCard tilt={4} onMouseEnter={playHoverClick} className="group rounded-xl border border-glass-border bg-[#161D2B]/90">
        <Link
          href={href}
          aria-label={`${project.kicker} case study`}
          className="relative block aspect-[16/9] overflow-hidden border-b border-glass-border"
        >
          <ImageWithFallback
            src={project.cover ?? project.images[0]?.src}
            alt=""
            fill
            sizes="(min-width: 1160px) 1096px, 100vw"
            placeholder={project.kicker}
            className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.025]"
          />
        </Link>

        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="m-0 flex gap-4 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
              <span>{project.num}</span>
              {project.dateAdded && <span>{project.dateAdded}</span>}
            </p>
            <h3 className="mb-0 mt-5 font-display text-[clamp(26px,3.4vw,38px)] font-semibold leading-tight tracking-[-0.02em] text-text-primary">
              {project.kicker}
            </h3>
            <p className="mb-0 mt-1.5 text-[15px] text-text-secondary">{project.title}</p>
          </div>

          <div className="lg:col-span-7">
            <p className="m-0 text-[15.5px] leading-[1.75] text-text-secondary">{project.description}</p>
            <ul className="m-0 mt-6 flex list-none flex-wrap gap-2 p-0 font-mono text-[11px] text-text-secondary">
              {project.tags.map((tag) => (
                <li key={tag} className="rounded border border-glass-border px-2 py-1">{tag}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-x-7 gap-y-4 text-[14px] font-medium">
              <Link href={href} className={LINK_CLASS}>Case study →</Link>
              {project.liveUrl && (
                <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Live site ↗</a>
              )}
              {project.githubUrl && (
                <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>GitHub ↗</a>
              )}
            </div>
          </div>
        </div>
      </SpotlightCard>
    </article>
  );
}

export default function ProjectsSection({ projects, config }: Props) {
  const ordered = [...projects].sort((a, b) => a.num.localeCompare(b.num));

  return (
    <section id="section-projects" className="mx-auto max-w-[1160px] px-5 py-24 sm:px-8 lg:py-32">
      <SectionHeading index="02" label="Systems" title="Featured projects" subtitle={config.projectsSubtitle} />
      <div className="flex flex-col gap-12 lg:gap-20">
        {ordered.map((project) => (
          <Reveal key={project.id}>
            <ProjectCard project={project} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
