import { useEffect } from 'react';
import { useTurfStore } from '../state/useTurfStore.js';

// ?demo script. Drives the app only through store actions (select, hover, demoCaption, resetView).
// Time spent while paused does not count, so Space resumes mid-step.
const find = (re) => useTurfStore.getState().changes.find((c) => re.test(c.headline))?.id;

const INTRO = { card: true, title: 'Home Turf', text: 'Claude + Tavily keep watch on Kéan Coffee’s neighborhood in Tustin, CA' };
const OUTRO = { card: true, title: 'From signal to action', text: 'Found by Tavily · scored for relevance · placed on the map · explained by Claude' };

export function useDemoDirector() {
  const status = useTurfStore((s) => s.status);
  const demo = useTurfStore((s) => s.demo);

  useEffect(() => {
    if (!demo || status !== 'ready') return undefined;
    const st = () => useTurfStore.getState();
    let dead = false;

    // Resolves after `ms` of un-paused time.
    const sleep = (ms) => new Promise((resolve) => {
      let left = ms;
      const t = setInterval(() => {
        if (dead) { clearInterval(t); resolve(); return; }
        if (!st().demoPaused) left -= 100;
        if (left <= 0) { clearInterval(t); resolve(); }
      }, 100);
    });
    const say = (text) => useTurfStore.setState({ demoCaption: text ? { text } : null });
    const choose = (id) => { if (id && st().selectedId !== id) st().select(id); };
    const clear = () => { if (st().selectedId) st().select(st().selectedId); };
    const scrollDetail = async (ms) => {
      const box = document.querySelector('[data-panel="right"] .overflow-y-auto');
      if (!box) return sleep(ms);
      const max = box.scrollHeight - box.clientHeight;
      if (max <= 0) return sleep(ms);
      for (let t = 0; t < ms && !dead; t += 100) {
        await sleep(100);
        box.scrollTop = (max * Math.min(1, (t + 100) / (ms * 0.85)));
      }
    };

    const run = async () => {
      while (!dead) {
        clear(); st().hover(null); st().resetView();
        useTurfStore.setState({ demoCaption: INTRO, demoFocus: null });
        await sleep(3800);
        useTurfStore.setState({ demoCaption: null });
        await sleep(700);

        useTurfStore.setState({ demoFocus: 'health' });
        say('Claude writes the health check. Every claim links to a real source found by Tavily.');
        await sleep(7000);
        useTurfStore.setState({ demoFocus: null });

        say('Each glow is one event. Size and brightness = Tavily relevance score (0–1). Red = threat, green = opportunity.');
        for (const re of [/Da Vien/, /7 Leaves/, /Patchwork/, /Tustin coffee guide/]) {
          const id = find(re);
          if (id) st().hover(id);
          await sleep(2300);
        }
        st().hover(null);

        const davien = find(/Da Vien/);
        if (davien) {
          choose(davien);
          say('The highest-scoring threat: a new coffee shop on the same street. Claude lays out how to respond.');
          await sleep(3000);
          await scrollDetail(9000);
        }

        const dutch = find(/Dutch Bros opening/);
        if (dutch) {
          const box = document.querySelector('[data-panel="right"] .overflow-y-auto');
          if (box) box.scrollTop = 0;
          choose(dutch);
          say('Events with a real address are pinned where they happen.');
          await sleep(7000);
        }

        const market = find(/District Farmers Market/);
        if (market) {
          choose(market);
          say('An opportunity: a weekly market on your doorstep, with steps to capitalize on it.');
          await sleep(7000);
        }

        clear();
        say('Back to the big picture: your shop at the center of every signal.');
        await sleep(400);
        st().resetView();
        await sleep(5000);

        useTurfStore.setState({ demoCaption: OUTRO });
        await sleep(5500);
      }
    };
    run();

    const toggle = () => useTurfStore.setState((s) => ({ demoPaused: !s.demoPaused }));
    const onKey = (e) => {
      if (e.code !== 'Space' || /^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) return;
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) toggle();
    };
    // Any manual click pauses, so the script never fights the user (the Demo pill handles its own click).
    const onPointer = (e) => {
      if (!e.target.closest?.('[data-demo-pill]')) useTurfStore.setState({ demoPaused: true });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      dead = true;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('pointerdown', onPointer, true);
      useTurfStore.setState({ demoCaption: null, demoFocus: null, demoPaused: false });
    };
  }, [demo, status]);
}
