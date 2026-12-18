import { ButtonLink } from "@/components/ui/button-link";

export default function Unauthorized() {
  return (
    <main className="flex min-h-[70vh] flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-6xl font-extrabold text-gold">401</div>
      <h1 className="text-2xl font-extrabold text-navy">লগইন প্রয়োজন</h1>
      <p className="max-w-sm text-sm text-muted">Please sign in to the admin panel.</p>
      <ButtonLink href="/admin-login" variant="navy">
        Admin login
      </ButtonLink>
    </main>
  );
}
