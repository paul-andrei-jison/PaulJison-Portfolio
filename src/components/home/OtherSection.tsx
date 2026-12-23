'use client';
import { useState } from 'react';
import type { SiteConfig, SocialLink } from '@/types';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';
import { scrollToSection } from '@/lib/smoothScroll';

interface Props { links: SocialLink[]; config: SiteConfig; }

const ICON_PATHS: Partial<Record<SocialLink['type'], string>> = {
  github: 'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22',
  linkedin: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  x: 'M4 4l16 16M20 4L4 20',
};

function CopyEmail({ email }: { email: string }) {
  const { playHoverClick } = useSciFiAudio();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    playHoverClick();
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Clipboard blocked: open the mail app instead.
      window.location.href = `mailto:${email}`;
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-glass-border bg-surface-solid p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <a
        href={`mailto:${email}`}
        className="min-w-0 break-words py-2 font-display text-[clamp(18px,2.6vw,28px)] font-medium tracking-[-0.01em] text-text-primary no-underline transition-colors hover:text-cyan"
      >
        {email}
      </a>
      <button
        type="button"
        onClick={copy}
        className="h-12 shrink-0 cursor-pointer rounded-lg bg-cyan px-7 text-[15px] font-semibold text-page-bg transition-[background-color,transform] hover:bg-[#7DD3FC] active:scale-[0.98] sm:min-w-[150px]"
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span>
      </button>
    </div>
  );
}

export default function OtherSection({ links, config }: Props) {
  const socials = links.filter((link) => link.type !== 'email');

  return (
    <footer id="section-other" className="mx-auto max-w-[1160px] px-5 pb-32 pt-24 sm:px-8 lg:pt-32">
      <div className="[&>div]:mb-6">
        <SectionHeading index="05" label="Contact" title="Get in touch" />
      </div>
      <Reveal>
        <p className="m-0 mb-8 flex items-baseline gap-3 text-[15px] leading-relaxed text-text-secondary">
          <span className="size-2 shrink-0 rounded-full bg-emerald" aria-hidden />
          Open for collaboration &amp; freelance · Davao City, GMT+8
        </p>
        <CopyEmail email={config.bookingEmail} />
        <ul className="m-0 mt-4 grid list-none gap-4 p-0 sm:grid-cols-3">
          {socials.map((link) => (
            <li key={link.type}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 rounded-xl border border-glass-border bg-surface-solid p-5 no-underline transition-colors hover:border-cyan/50"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0 text-cyan" aria-hidden>
                  <path d={ICON_PATHS[link.type]} />
                </svg>
                <span className="min-w-0">
                  <span className="block text-[16px] font-medium text-text-primary">{link.platform}</span>
                  <span className="block truncate text-[14px] text-text-secondary">{link.handle}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
      <div className="mt-14 flex items-center justify-between border-t border-glass-border pt-4 text-[14px] text-text-muted">
        <span>© 2026 Paul Jison</span>
        <button
          type="button"
          onClick={() => scrollToSection('section-home')}
          className="-mr-3 h-11 cursor-pointer px-3 text-text-secondary transition-colors hover:text-text-primary"
        >
          Back to top
        </button>
      </div>
    </footer>
  );
}
