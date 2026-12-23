'use client';
import type { ReactNode } from 'react';
import type { SiteConfig, AboutData, Project, SkillGroup, SocialLink, AchievementsData } from '@/types';
import NavPill from '@/components/home/NavPill';
import HeroSection from '@/components/home/HeroSection';
import KineticMarquee from '@/components/home/KineticMarquee';
import AboutSection from '@/components/home/AboutSection';
import ProjectsSection from '@/components/home/ProjectsSection';
import SkillsSection from '@/components/home/SkillsSection';
import AchievementsSection from '@/components/home/AchievementsSection';
import OtherSection from '@/components/home/OtherSection';
import DimensionView from '@/components/home/DimensionView';
import PlasmaDivider from '@/components/ui/PlasmaDivider';
import { useDimension } from '@/context/DimensionContext';
import { cn } from '@/lib/cn';

interface Props {
  config: SiteConfig;
  about: AboutData;
  projects: Project[];
  skills: SkillGroup[];
  links: SocialLink[];
  achievements: AchievementsData;
}

/**
 * The page stays mounted, but hidden, while a dimension is open: that keeps the scroll position
 * and the AI chat. The sections come in as children, so changing dimension doesn't re-render them.
 */
function PageLayer({ projects, children }: { projects: Project[]; children: ReactNode }) {
  const { activeDimension } = useDimension();
  const isHome = activeDimension === 'home';
  return (
    <>
      {isHome && <NavPill />}
      <div data-portal-layer inert={!isHome} className={cn(!isHome && 'invisible')}>{children}</div>
      {!isHome && <DimensionView key={activeDimension} dimension={activeDimension} projects={projects} />}
    </>
  );
}

export default function HomePageClient({ config, about, projects, skills, links, achievements }: Props) {
  return (
    <PageLayer projects={projects}>
      <HeroSection config={config} />
      <KineticMarquee />
      <AboutSection about={about} config={config} />
      <ProjectsSection config={config} />
      <SkillsSection skills={skills} config={config} />
      <PlasmaDivider />
      <AchievementsSection achievements={achievements} />
      <PlasmaDivider flip />
      <OtherSection links={links} config={config} />
    </PageLayer>
  );
}
