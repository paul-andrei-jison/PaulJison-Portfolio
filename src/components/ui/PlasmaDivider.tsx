import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Faint band of energy between two sections. Takes no layout space and never covers text. */
export default function PlasmaDivider({ flip = false }: { flip?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none relative -z-[1] h-0">
      <div className={cn('absolute inset-x-0 top-0 h-[180px] -translate-y-1/2 overflow-hidden opacity-30 sm:h-[260px]', flip && '-scale-x-100')}>
        <Image
          src="/assets/plasma-band.webp"
          alt=""
          fill
          sizes="100vw"
          className="object-cover motion-safe:animate-[plasma-drift_18s_ease-in-out_infinite_alternate]"
        />
      </div>
    </div>
  );
}
