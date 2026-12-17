import { useLayoutEffect, useRef } from 'react';

/** Shrinks the element's --fit scale until its content fits without scrolling. */
export function useFit<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    let scale = 1;
    el.style.setProperty('--fit', '1');
    while (scale > 0.35 && el.scrollHeight > el.clientHeight + 1) {
      scale -= 0.05;
      el.style.setProperty('--fit', scale.toFixed(2));
    }
  };
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    window.addEventListener('resize', fit);
    void document.fonts.ready.then(fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return ref;
}
