import Reveal from '@/components/ui/Reveal';

interface Props {
  /** Two-digit position on the page, e.g. "01". */
  index: string;
  label: string;
  title: string;
  subtitle?: string;
}

export default function SectionHeading({ index, label, title, subtitle }: Props) {
  return (
    <Reveal className="mb-12 sm:mb-16">
      <p className="m-0 font-mono text-[11px] uppercase tracking-[0.16em] text-text-muted">
        <span className="text-accent">{index}</span> {'//'} {label}
      </p>
      <h2 className="mb-0 mt-5 max-w-3xl font-display text-[clamp(30px,4.6vw,48px)] font-semibold leading-[1.1] tracking-[-0.02em] text-text-primary">
        {title}
      </h2>
      {subtitle && <p className="mb-0 mt-4 max-w-xl text-[15px] leading-relaxed text-text-secondary">{subtitle}</p>}
    </Reveal>
  );
}
