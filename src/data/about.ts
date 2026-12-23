import type { AboutData } from '@/types';

const about: AboutData = {
  metadata: [
    { label: 'Education', value: 'Senior High School · Class of 2028' },
    { label: 'Focus', value: 'Full-Stack → Machine Learning' },
    { label: 'Athletics', value: 'Varsity Soccer & Table Tennis' },
  ],
  narrative: [
    {
      label: 'Craft',
      lead: 'I build scalable apps, websites, and automations.',
      text: 'I care about the trade-offs behind the technology, so I can help pick the right solution for what a business actually needs. My two live projects both put AI to work: PixelForge turns screenshots into code, and DocuMind answers questions about your documents.',
    },
    {
      label: 'Machine learning',
      lead: "Building with AI made it feel less like a black box. Now I'm learning what's inside.",
      text: "I'm working up from the fundamentals: NumPy for the math, Matplotlib to see the data, then regression and classification models.",
    },
  ],
  facts: [
    { title: 'Community', text: 'Active member of the Boy Scouts and a three-year varsity athlete in soccer and table tennis.' },
    { title: 'Education', text: 'Currently attending senior high school. Expected graduation: May 2028.' },
    { title: 'HKIMO & Hackathons', text: 'Participated in the Hong Kong International Mathematical Olympiad and multiple online hackathons.' },
  ],
};

export default about;
