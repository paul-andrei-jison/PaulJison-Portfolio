'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type Dimension = 'home' | 'ml' | 'swe';
/** 1 plunges forward into something, -1 pulls back out. */
export type WarpDirection = 1 | -1;

/** How long the 3D scene takes to fly from one state to the next. */
export const WARP_MS = 650;

interface DimensionContextValue {
  activeDimension: Dimension;
  isTransitioning: boolean;
  warpDirection: WarpDirection;
  /** Runs the 3D fly-through on its own, for page changes that keep the same dimension. */
  startWarp: (direction: WarpDirection) => void;
  enterDimension: (dimension: Exclude<Dimension, 'home'>) => void;
  exitDimension: () => void;
}

const DimensionContext = createContext<DimensionContextValue | null>(null);

/** Entering a dimension adds a history entry, so the browser's Back button leaves the dimension, not the site. */
const dimensionInHistory = (state: unknown): Dimension =>
  (state as { dimension?: Dimension } | null)?.dimension ?? 'home';

export function DimensionProvider({ children }: { children: ReactNode }) {
  const [activeDimension, setActiveDimension] = useState<Dimension>('home');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [warpDirection, setWarpDirection] = useState<WarpDirection>(1);
  const warpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startWarp = useCallback((direction: WarpDirection) => {
    if (warpTimer.current) return;
    setWarpDirection(direction);
    setIsTransitioning(true);
    warpTimer.current = setTimeout(() => {
      warpTimer.current = null;
      setIsTransitioning(false);
    }, WARP_MS);
  }, []);

  const enterDimension = useCallback((dimension: Exclude<Dimension, 'home'>) => {
    startWarp(1);
    window.history.pushState({ dimension }, '');
    setActiveDimension(dimension);
  }, [startWarp]);

  const exitDimension = useCallback(() => {
    startWarp(-1);
    // Going back triggers the popstate handler below.
    if (dimensionInHistory(window.history.state) !== 'home') window.history.back();
    else setActiveDimension('home');
  }, [startWarp]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      // Case studies keep the dimension they were opened from.
      if (window.location.pathname !== '/') return;
      const dimension = dimensionInHistory(e.state);
      startWarp(dimension === 'home' ? -1 : 1);
      setActiveDimension(dimension);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [startWarp]);

  useEffect(() => () => {
    if (warpTimer.current) clearTimeout(warpTimer.current);
    warpTimer.current = null;
  }, []);

  const value = useMemo(
    () => ({ activeDimension, isTransitioning, warpDirection, startWarp, enterDimension, exitDimension }),
    [activeDimension, isTransitioning, warpDirection, startWarp, enterDimension, exitDimension],
  );
  return <DimensionContext value={value}>{children}</DimensionContext>;
}

export function useDimension() {
  const value = useContext(DimensionContext);
  if (!value) throw new Error('useDimension must be used inside DimensionProvider');
  return value;
}
