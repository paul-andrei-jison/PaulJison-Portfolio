import type { Dimension } from '@/context/DimensionContext';

export interface DimensionInfo {
  num: string;
  title: string;
  /** For tight spaces on phones. */
  shortTitle: string;
  subtitle: string;
  cover: string;
  meta: string;
  /** Rim light: main colour, then the one it fades into. */
  rim: [string, string];
  /** Projects shown inside, by id. */
  projectIds: string[];
}

export const DIMENSIONS: Record<Exclude<Dimension, 'home'>, DimensionInfo> = {
  ml: {
    num: '01',
    title: 'Machine Learning',
    shortTitle: 'ML',
    subtitle: 'Local RAG pipelines, in-browser inference & applied ML systems.',
    cover: '/assets/documind-visual.png',
    meta: '2 SYSTEMS · PYTHON · OLLAMA · TRANSFORMERS',
    rim: ['#818CF8', '#38BDF8'],
    projectIds: ['documind'],
  },
  swe: {
    num: '02',
    title: 'Software Development',
    shortTitle: 'Software',
    subtitle: 'Full-stack web apps, cloud deployment & production UI systems.',
    cover: '/assets/pixelforge-visual.png',
    meta: '1 SYSTEM · NEXT.JS · TYPESCRIPT · AWS',
    rim: ['#60A5FA', '#94A3B8'],
    projectIds: ['pixelforge'],
  },
};
