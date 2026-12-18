"use client";

import { useEffect, useState } from "react";

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function partsUntil(target: number, now: number): Parts | null {
  const diff = target - now;
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

/**
 * Live countdown to the event. The current time is read only in the browser (inside an effect),
 * so the server-rendered/prerendered HTML is identical for everyone and there is no hydration mismatch.
 */
export function Countdown({ targetIso }: { targetIso: string }) {
  const [parts, setParts] = useState<Parts | null | undefined>(undefined);

  useEffect(() => {
    const target = new Date(targetIso).getTime();
    const tick = () => setParts(partsUntil(target, Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (parts === null) {
    return <p className="text-sm font-bold text-gold">The reunion is here — see you there!</p>;
  }

  const items: Array<[string, number | undefined]> = [
    ["Days", parts?.days],
    ["Hours", parts?.hours],
    ["Min", parts?.minutes],
    ["Sec", parts?.seconds],
  ];

  return (
    <div className="flex gap-3" role="timer" aria-label="Time until the reunion">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-16 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center backdrop-blur">
          <div className="text-2xl font-extrabold tabular-nums text-white">
            {value === undefined ? "--" : String(value).padStart(2, "0")}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-gold">{label}</div>
        </div>
      ))}
    </div>
  );
}
