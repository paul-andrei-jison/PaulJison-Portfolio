import Lenis from 'lenis';

let lenis: Lenis | null = null;

/** Starts smooth scrolling for the page and returns a cleanup function. */
export function startSmoothScroll(): () => void {
  const instance = new Lenis({ autoRaf: true, allowNestedScroll: true });
  lenis = instance;
  return () => {
    instance.destroy();
    if (lenis === instance) lenis = null;
  };
}

/**
 * Use this instead of element.scrollIntoView({ behavior: 'smooth' }): the browser's own
 * smooth scroll gets cancelled if Lenis is still easing from a previous scroll.
 */
export function scrollToSection(id: string, { immediate = false } = {}): void {
  const element = document.getElementById(id);
  if (!element) return;
  // `force` because the page may still be locked behind a full-screen view.
  if (lenis) lenis.scrollTo(element, { immediate, force: immediate });
  else element.scrollIntoView();
}
