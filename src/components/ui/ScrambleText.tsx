'use client';
import { useScramble } from '@/hooks/useScramble';

interface Props { text: string; delay?: number; duration?: number; }

export default function ScrambleText({ text, delay, duration }: Props) {
  const { settled, noise } = useScramble(text, { delay, duration });

  return (
    <span className="relative inline-block">
      {/* The real text holds the layout steady and is what screen readers announce. */}
      <span className="opacity-0">{text}</span>
      <span className="absolute inset-0 whitespace-nowrap" aria-hidden>
        {settled}
        <span className="text-cyan">{noise}</span>
      </span>
    </span>
  );
}
