'use client';
import { useState } from 'react';
import type { SiteConfig, SocialLink } from '@/types';
import SectionHeading from '@/components/ui/SectionHeading';

interface Props { links: SocialLink[]; config: SiteConfig; }

function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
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
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy email address ${email}`}
      className="group flex w-full cursor-pointer flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-y border-glass-border py-7 text-left transition-colors hover:border-text-secondary/30"
    >
      <span className="min-w-0 break-all font-display text-[clamp(20px,3.4vw,36px)] font-medium tracking-[-0.015em] text-text-primary">{email}</span>
      <span className="font-mono text-[12px] text-text-secondary transition-colors group-hover:text-accent" aria-live="polite">
        {copied ? 'Copied' : 'Copy'}
      </span>
    </button>
  );
}

export default function OtherSection({ links, config }: Props) {
  const socials = links.filter((link) => link.type !== 'email');

  return (
    <footer id="section-other" className="mx-auto max-w-[1160px] px-5 pb-36 pt-24 sm:px-8 lg:pt-32">
      <SectionHeading index="05" label="Contact" title="Get in touch" subtitle="Open to collaboration and freelance work." />

      <CopyEmail email={config.bookingEmail} />

      <ul className="m-0 mt-8 grid list-none gap-6 p-0 sm:grid-cols-3">
        {socials.map((link) => (
          <li key={link.type}>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="group block no-underline">
              <span className="block text-[15px] font-medium text-text-primary transition-colors group-hover:text-accent">{link.platform} ↗</span>
              <span className="mt-1 block font-mono text-[12px] text-text-muted">{link.handle}</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="mb-0 mt-20 flex flex-wrap justify-between gap-x-6 gap-y-2 font-mono text-[11px] text-text-muted">
        <span>{config.name}</span>
        <span>{config.location} · {config.coordinates}</span>
      </p>
    </footer>
  );
}
