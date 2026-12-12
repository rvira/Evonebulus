/**
 * 统一的动画循环：标签页隐藏时停止 requestAnimationFrame，回来后继续，
 * 时间是累计的"播放时间"而不是墙上时钟，暂停期间不会跳帧。返回停止函数。
 */
export function startLoop(onFrame: (time: number, dt: number) => void) {
  let raf = 0;
  let last = 0;
  let time = 0;
  const frame = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    time += dt;
    onFrame(time, dt);
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVisibility);
  if (!document.hidden) start();
  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
