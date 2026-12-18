import { ButtonLink } from "@/components/ui/button-link";

export default function Forbidden() {
  return (
    <main className="flex min-h-[70vh] flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-6xl font-extrabold text-gold">403</div>
      <h1 className="text-2xl font-extrabold text-navy">এই পেজ দেখার অনুমতি আপনার নেই</h1>
      <p className="max-w-sm text-sm text-muted">Your role does not include access to this section. Ask a Super Admin if you need it.</p>
      <ButtonLink href="/admin" variant="navy">
        Back to dashboard
      </ButtonLink>
    </main>
  );
}
