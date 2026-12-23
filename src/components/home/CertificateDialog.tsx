'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import type { Credential } from '@/types';
import { cn } from '@/lib/cn';

export function VerifyLink({ credential, className }: { credential: Credential; className?: string }) {
  return (
    <a
      href={credential.verifyUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Verify ${credential.title} on Coursera`}
      className={cn('text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent', className)}
    >
      Verify on Coursera ↗
    </a>
  );
}

/** Full-screen certificate view. A native modal dialog handles focus trapping and Escape. */
export default function CertificateDialog({ credential, onClose }: { credential: Credential; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <dialog
      ref={ref}
      data-lenis-prevent
      aria-label={credential.title}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center bg-page-bg/70 p-4 text-text-primary backdrop-blur-xl backdrop:bg-transparent open:flex"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        className="w-[min(94vw,1080px,108vh)] overflow-hidden rounded-xl border border-cyan/30 bg-surface-solid shadow-[0_30px_120px_rgba(56,189,248,0.18)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3 text-[14px]">
          <span>
            {credential.title}
            <span className="ml-3 font-mono text-[11px] text-text-muted">{credential.issued}</span>
          </span>
          <span className="flex items-center gap-5">
            <VerifyLink credential={credential} />
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="cursor-pointer text-text-secondary transition-colors hover:text-text-primary"
            >
              Close
            </button>
          </span>
        </div>
        <div className="relative aspect-[22/17]">
          <Image src={credential.image} alt={`${credential.title} certificate`} fill sizes="(min-width: 1150px) 1080px, 94vw" className="object-contain" />
        </div>
      </motion.div>
    </dialog>
  );
}
