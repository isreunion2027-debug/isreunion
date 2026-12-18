import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const PROVIDER_LABEL: Record<string, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  BANK: "Bank",
  SSLCOMMERZ: "Online",
};

const BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PROCESSING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  PAID: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-red-100 text-red-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-700",
  REFUNDED: "bg-violet-100 text-violet-800",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold", BADGE[status] ?? "bg-slate-100")}>
      {status}
    </span>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="eyebrow text-gold-dark">{eyebrow}</div>
        <h1 className="mt-1 text-2xl font-extrabold text-navy md:text-3xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-white p-5", className)}>
      {title ? <h2 className="mb-4 text-lg font-extrabold text-navy">{title}</h2> : null}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <>
      <div className="text-xs font-bold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-navy">{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted">{hint}</div> : null}
    </>
  );
  const cls = "block rounded-2xl border border-line bg-white p-5";
  return href ? (
    <Link href={href} className={cn(cls, "hover:border-gold")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Key/value rows for detail pages. */
export function Facts({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-bold text-muted">{k}</dt>
          <dd className="min-w-0 break-words text-ink">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Status tabs that keep the search query. Plain links: works without JavaScript. */
export function FilterTabs({
  base,
  current,
  options,
  q,
}: {
  base: string;
  current: string;
  options: readonly string[];
  q: string;
}) {
  return (
    <nav aria-label="Filter" className="mb-4 flex flex-wrap gap-2">
      {options.map((o) => {
        const params = new URLSearchParams();
        params.set("status", o);
        if (q) params.set("q", q);
        return (
          <Link
            key={o}
            href={`${base}?${params}`}
            aria-current={o === current ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-extrabold",
              o === current ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:border-gold",
            )}
          >
            {o}
          </Link>
        );
      })}
    </nav>
  );
}

export function SearchBox({ base, status, q, placeholder }: { base: string; status: string; q: string; placeholder: string }) {
  return (
    <form action={base} method="get" role="search" className="mb-4 flex gap-2">
      <input type="hidden" name="status" value={status} />
      <input
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label="Search"
        maxLength={64}
        className="w-full max-w-sm rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-gold"
      />
      <button type="submit" className="rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white">
        Search
      </button>
    </form>
  );
}

export function Pagination({ base, page, pages, params }: { base: string; page: number; pages: number; params: Record<string, string> }) {
  if (pages <= 1) return null;
  const href = (p: number) => `${base}?${new URLSearchParams({ ...params, page: String(p) })}`;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center gap-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="font-bold text-navy hover:underline">
          ← Prev
        </Link>
      ) : null}
      <span className="text-muted">
        Page {page} / {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="font-bold text-navy hover:underline">
          Next →
        </Link>
      ) : null}
    </nav>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">{children}</div>;
}

/** Table wrapper that scrolls sideways on phones instead of breaking the layout. */
export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[720px] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:text-xs [&_th]:font-extrabold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
        {children}
      </table>
    </div>
  );
}

export const dhakaDateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const fmtDate = (d: Date | null | undefined) => (d ? dhakaDateTimeFmt.format(d) : "—");

export const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-2.5 text-sm text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15";
export const labelClass = "text-xs font-extrabold text-[#46536a]";
