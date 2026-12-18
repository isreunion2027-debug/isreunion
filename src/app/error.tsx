"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Generic error screen. Never shows error.message to visitors (it can contain internals);
 * only the digest, which matches the server log entry.
 */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="eyebrow text-gold-dark">Something went wrong</div>
      <h1 className="text-3xl font-extrabold text-navy">à¦¦à§à¦ƒà¦–à¦¿à¦¤, à¦à¦•à¦Ÿà¦¿ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤</h1>
      <p className="max-w-md text-sm text-muted">à¦à¦•à¦Ÿà§ à¦ªà¦°à§‡ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¥à¦¾à¦•à¦²à§‡ à¦†à¦¯à¦¼à§‹à¦œà¦• à¦•à¦®à¦¿à¦Ÿà¦¿à¦° à¦¸à¦™à§à¦—à§‡ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦•à¦°à§à¦¨à¥¤</p>
      {error.digest ? <p className="text-xs text-muted">Reference: {error.digest}</p> : null}
      <div className="mt-2 flex gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-lg bg-gold px-5 py-3 text-sm font-extrabold text-navy hover:bg-gold-light"
        >
          Try again
        </button>
        <Link href="/" className="rounded-lg bg-[#eef1f5] px-5 py-3 text-sm font-extrabold text-[#263650]">
          Go home
        </Link>
      </div>
    </main>
  );
}
