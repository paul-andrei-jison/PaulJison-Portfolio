'use client';
import { useRef, useEffect } from 'react';
import type { SiteConfig } from '@/types';
import { usePortal } from '@/components/ui/PortalTransition';
import ScrambleText from '@/components/ui/ScrambleText';
import { useAIChat, type ModelStatus } from '@/hooks/useAIChat';
import { useSciFiAudio } from '@/hooks/useSciFiAudio';
import { cn } from '@/lib/cn';
import { scrollToSection } from '@/lib/smoothScroll';

interface Props { config: SiteConfig; }

const QUESTIONS = ['What do you build?', "What's your stack?", 'How to hire you?'];

const STATUS_LABELS: Record<ModelStatus, string> = {
  idle: 'Starting',
  downloading: 'Loading model',
  ready: 'Ready',
  thinking: 'Thinking',
  error: 'Offline',
};

const CHIP_CLASS =
  'cursor-pointer rounded-md border border-glass-border bg-transparent px-3 py-1.5 font-mono text-[11.5px] text-text-secondary transition-colors duration-200 hover:border-text-secondary/40 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40';

export default function HeroSection({ config }: Props) {
  const { messages, ask, retry, modelStatus, downloadPct, hasPendingMessage } = useAIChat();
  const { playHoverClick } = useSciFiAudio();
  const dive = usePortal();
  const transcriptRef = useRef<HTMLDivElement>(null);

  // Scroll the transcript itself, so new messages never move the page.
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('chat') as HTMLInputElement;
    const question = input.value.trim();
    if (!question || inputDisabled) return;
    ask(question);
    input.value = '';
  };

  const inputDisabled = modelStatus === 'idle' || modelStatus === 'thinking' || modelStatus === 'error' || hasPendingMessage;

  return (
    <section
      id="section-home"
      className="mx-auto flex min-h-screen max-w-[1160px] flex-col justify-center px-5 pb-32 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="motion-safe:animate-[fadeUp_0.7s_ease_both]">
        <p className="m-0 font-mono text-[11px] tracking-[0.16em] text-text-muted max-[359px]:tracking-[0.05em]">
          <ScrambleText text="DAVAO CITY · GMT+8 · FULL-STACK → ML" duration={1.1} />
        </p>
        <h1 className="mb-0 mt-6 font-display text-[clamp(48px,9vw,96px)] font-bold leading-[0.98] tracking-[-0.035em] text-text-primary">
          <ScrambleText text={config.name} delay={0.15} duration={1.2} />
        </h1>
        <p className="mb-0 mt-6 max-w-xl text-[17px] leading-relaxed text-text-secondary">
          Full-stack developer building and shipping AI-powered web apps, now going deeper into machine learning.
        </p>
      </div>

      {/* AI prompt */}
      <div className="sheen-border mt-12 w-full max-w-[760px] rounded-xl motion-safe:animate-[fadeUp_0.7s_0.12s_ease_both]">
        <div className="overflow-hidden rounded-xl border border-glass-border bg-[#161D2B]/95 backdrop-blur-md">
          <div className="flex h-10 items-center justify-between border-b border-glass-border px-4 font-mono text-[11px] text-text-muted">
            <span>ask-paul</span>
            <span className="flex items-center gap-2">
              {modelStatus === 'error' && (
                <button
                  type="button"
                  onClick={retry}
                  className="cursor-pointer text-text-primary underline decoration-white/30 underline-offset-4 hover:decoration-white"
                >
                  Retry
                </button>
              )}
              <span className={cn('size-1.5 rounded-full', modelStatus === 'ready' || modelStatus === 'thinking' ? 'bg-accent' : 'bg-white/20')} />
              {STATUS_LABELS[modelStatus]}
              {modelStatus === 'downloading' && downloadPct > 0 && ` ${downloadPct}%`}
            </span>
          </div>

          <div ref={transcriptRef} className="flex max-h-[300px] flex-col gap-4 overflow-y-auto px-4 py-5 text-[14.5px] leading-[1.7]">
            <p className="m-0 text-text-secondary">
              Ask about Paul&apos;s projects, stack, or how to get in touch. The model runs entirely in your browser.
            </p>
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <p key={msg.id} className="m-0 flex gap-3 text-text-primary">
                  <span className="font-mono text-text-muted" aria-hidden>&gt;</span>
                  <span className="min-w-0 break-words">{msg.text}</span>
                </p>
              ) : (
                <p key={msg.id} className="m-0 break-words pl-5 text-text-secondary">{msg.text}</p>
              ),
            )}
          </div>

          <div className="flex flex-wrap gap-2 px-4 pb-4">
            {QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                disabled={inputDisabled}
                onMouseEnter={playHoverClick}
                onClick={() => { playHoverClick(); ask(question); }}
                className={CHIP_CLASS}
              >
                {question}
              </button>
            ))}
            <button
              type="button"
              onMouseEnter={playHoverClick}
              onClick={(e) => dive(e.currentTarget, () => scrollToSection('section-projects', { immediate: true }))}
              className={CHIP_CLASS}
            >
              See projects ↓
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-3 border-t border-glass-border py-2 pl-4 pr-2 transition-colors focus-within:border-accent/50"
          >
            <span className="font-mono text-sm text-text-muted" aria-hidden>&gt;</span>
            {/* 16px on small screens: iOS zooms the page when focusing smaller inputs. */}
            <input
              name="chat"
              autoComplete="off"
              aria-label="Chat with Paul's AI"
              placeholder="Ask anything about Paul"
              className="min-w-0 flex-1 border-none bg-transparent font-mono text-base text-text-primary outline-none placeholder:text-text-muted sm:text-[13.5px]"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={inputDisabled}
              className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      <button
        type="button"
        onClick={() => scrollToSection('section-about')}
        className="group mt-10 flex cursor-pointer items-center gap-3 self-start font-mono text-[11px] tracking-[0.12em] text-text-muted transition-colors hover:text-text-primary"
      >
        <span className="flex size-9 items-center justify-center rounded-full border border-cyan/40 text-cyan motion-safe:animate-[cue-glow_2.4s_ease-in-out_infinite]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="motion-safe:animate-[scroll-cue_1.6s_ease-in-out_infinite]">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
        Scroll to explore
      </button>
    </section>
  );
}
