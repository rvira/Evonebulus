import { useEffect, useRef } from 'react';
import gsap from 'gsap';

const intFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const formatInt = (v: number) => intFormat.format(Math.round(v));

/** 数字滚动：值变化时从旧值滚到新值 */
export function Ticker({ value, format = formatInt, duration = 1.4 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const state = useRef({ v: 0 });
  useEffect(() => {
    const tween = gsap.to(state.current, {
      v: value,
      duration,
      ease: 'power3.out',
      onUpdate: () => {
        if (ref.current) ref.current.textContent = format(state.current.v);
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, format, duration]);
  return (
    <span ref={ref} className="ticker">
      {format(0)}
    </span>
  );
}
