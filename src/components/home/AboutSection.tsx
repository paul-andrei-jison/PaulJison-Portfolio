import type { AboutData, SiteConfig } from '@/types';
import ImageWithFallback from '@/components/ui/ImageWithFallback';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';

interface Props { about: AboutData; config: SiteConfig; }

export default function AboutSection({ about, config }: Props) {
  const metadata = [{ label: 'Location', value: config.location }, ...about.metadata];

  return (
    <section id="section-about" className="mx-auto max-w-[1160px] px-5 py-24 sm:px-8 lg:py-32">
      <SectionHeading index="01" label="Identity" title="Full-stack developer, moving into machine learning." />

      <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
        <div className="self-start lg:sticky lg:top-28 lg:col-span-5">
          <Reveal className="relative aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-lg border border-glass-border">
            <ImageWithFallback
              src={config.profilePhoto}
              alt={`Portrait of ${config.name}`}
              fill
              sizes="300px"
              placeholder={config.name}
              className="object-cover"
            />
          </Reveal>
          <Reveal delay={0.12}>
            <dl className="m-0 mt-8 max-w-[400px] font-mono text-[12px]">
              {metadata.map((row) => (
                <div key={row.label} className="grid grid-cols-[96px_1fr] gap-4 border-t border-glass-border py-2.5">
                  <dt className="text-text-muted">{row.label}</dt>
                  <dd className="m-0 text-text-primary">{row.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <div className="flex flex-col gap-20 lg:col-span-7 lg:gap-28">
          {about.narrative.map((block) => (
            <Reveal key={block.label}>
              <h3 className="m-0 font-mono text-[11px] font-normal uppercase tracking-[0.16em] text-text-muted">{block.label}</h3>
              <p className="mb-0 mt-5 font-display text-[clamp(22px,2.6vw,30px)] font-medium leading-[1.3] tracking-[-0.01em] text-text-primary">
                {block.lead}
              </p>
              <p className="mb-0 mt-5 text-[16px] leading-[1.75] text-text-secondary">{block.text}</p>
            </Reveal>
          ))}

          <div>
            <div className="flex flex-col gap-4">
              {about.facts.map((fact, i) => (
                <Reveal key={fact.title} delay={i * 0.08} className="rounded-lg border border-glass-border bg-[#161D2B]/90 p-6">
                  <h3 className="m-0 font-display text-[17px] font-medium text-text-primary">{fact.title}</h3>
                  <p className="mb-0 mt-2 text-[14.5px] leading-relaxed text-text-secondary">{fact.text}</p>
                </Reveal>
              ))}
            </div>
            <p className="mb-0 mt-8 flex items-center gap-2.5 font-mono text-[12px] text-text-secondary">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden />
              Open to collaboration &amp; freelance
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
