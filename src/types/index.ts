// Shared primitive
export interface TextPart {
  text: string;
  bold?: boolean;
}

// config.ts
export interface SiteConfig {
  name: string;
  title: string;
  location: string;
  coordinates: string;
  profilePhoto: string;
  githubUrl: string;
  bookingEmail: string;
  projectsSubtitle: string;
  skillsSubtitle: string;
  linksSubtitle: string;
}

// about.ts
export interface AboutFact {
  title: string;
  text: string;
}

export interface AboutMetadata {
  label: string;
  value: string;
}

export interface AboutNarrative {
  label: string;
  lead: string;
  text: string;
}

export interface AboutData {
  metadata: AboutMetadata[];
  narrative: AboutNarrative[];
  facts: AboutFact[];
}

// projects.ts
export interface ProjectImage {
  src: string;
  placeholder: string;
}

export interface Project {
  id: string;
  num: string;
  kicker: string;
  title: string;
  description: string;
  tags: string[];
  /** Wide visual for the home page card; falls back to the first image. */
  cover?: string;
  images: ProjectImage[];
  githubUrl?: string;
  liveUrl?: string;
  whatILearned?: string[];
  howToUse?: string;
  dateAdded?: string;
}

// skills.ts
export interface SkillGroup {
  label: string;
  skills: string[];
}

// achievements.ts
export type CredentialCategory = 'Engineering' | 'Frontend' | 'Backend' | 'AI & Python' | 'Cloud';

export interface Credential {
  title: string;
  /** path inside /public */
  image: string;
  issued: string;
  verifyUrl: string;
}

export interface AchievementsData {
  featured: Credential & { description: string };
  items: (Credential & { id: string; category: CredentialCategory })[];
}

// links.ts
export type SocialLinkType = 'github' | 'linkedin' | 'x' | 'email';

export interface SocialLink {
  platform: string;
  handle: string;
  url: string;
  type: SocialLinkType;
}

// guestbook.ts
export interface GuestbookEntry {
  id: string;
  name: string;
  message: string;
  timestamp: string;
}
