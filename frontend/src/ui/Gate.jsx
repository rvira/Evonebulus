import { useTurfStore } from '../state/useTurfStore.js';

export default function Gate() {
  const status = useTurfStore((s) => s.status);
  const error = useTurfStore((s) => s.error);
  const demoLogin = useTurfStore((s) => s.demoLogin);
  return (
    <div className="pointer-events-auto grid h-full place-items-center p-6">
      <div className="panel w-full max-w-sm p-6">
        <div className="text-[15px] font-medium">Home Turf</div>
        {status === 'loading' && <p className="mt-2 text-ink-300">Loading your turf…</p>}
        {status === 'signed_out' && (
          <>
            <p className="mt-2 text-ink-300">Sign in to see what the chains near you are doing</p>
            <div className="mt-4 flex gap-2">
              <a href="/login" className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-white/[0.08] text-[13px] text-ink-300 transition-colors hover:bg-ink-800">Log in</a>
              <button onClick={demoLogin} className="h-9 flex-1 rounded-lg bg-ink-50 text-[13px] font-medium text-ink-950 transition-colors hover:bg-white">Demo login</button>
            </div>
          </>
        )}
        {status === 'needs_setup' && (
          <p className="mt-2 text-ink-300">Add your business first. <a className="text-amber hover:underline" href="/setup">Set up your business</a></p>
        )}
        {status === 'error' && <p className="mt-2 text-threat">{error}</p>}
      </div>
    </div>
  );
}
