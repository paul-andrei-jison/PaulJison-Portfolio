'use client';

import { useEffect, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { MotionConfig } from 'framer-motion';
import { DimensionProvider } from '@/context/DimensionContext';
import CustomCursor from '@/components/ui/CustomCursor';
import PortalTransition from '@/components/ui/PortalTransition';
import { startSmoothScroll } from '@/lib/smoothScroll';
import 'lenis/dist/lenis.css';

// Loaded after first paint so three.js doesn't delay the page content.
const NeuralCanvas = dynamic(() => import('@/components/3d/NeuralCanvas'), { ssr: false });

export default function SciFiShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return startSmoothScroll();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <DimensionProvider>
        {/* The gradient is what shows while the canvas loads, or if WebGL is unavailable. */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 bg-page-bg bg-[radial-gradient(ellipse_at_top,rgba(148,163,184,0.06),transparent_60%)]"
        >
          <NeuralCanvas />
        </div>
        <PortalTransition>{children}</PortalTransition>
      </DimensionProvider>
      <CustomCursor />
    </MotionConfig>
  );
}
