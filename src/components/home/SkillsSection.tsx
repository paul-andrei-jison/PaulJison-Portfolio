'use client';
import type { SkillGroup, SiteConfig } from '@/types';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';

interface Props { skills: SkillGroup[]; config: SiteConfig; }

export default function SkillsSection({ skills, config }: Props) {
  const { playHoverClick } = useSciFiAudio();

  return (
    <section id="section-skills" className="mx-auto max-w-[1160px] px-5 py-24 sm:px-8 lg:py-32">
      <SectionHeading index="03" label="Capabilities" title="Skills and tools" subtitle={config.skillsSubtitle} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {skills.map((group, i) => (
          <Reveal key={group.label} delay={i * 0.09}>
            <SpotlightCard tilt={12} onMouseEnter={playHoverClick} className="rounded-lg border border-glass-border bg-[#161D2B]/90 p-6">
              <h3 className="m-0 font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-text-muted">{group.label}</h3>
              <ul className="m-0 mt-5 list-none p-0">
                {group.skills.map((skill) => (
                  <li key={skill} className="border-t border-glass-border py-2.5 text-[15px] text-text-primary">{skill}</li>
                ))}
              </ul>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
