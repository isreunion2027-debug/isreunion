import { Brand } from "@/components/layout/brand";
import { ButtonLink } from "@/components/ui/button-link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-1 flex-col items-center justify-center gap-5 bg-cream px-6 text-center">
      <Brand />
      <div className="text-7xl font-extrabold text-gold">404</div>
      <h1 className="text-2xl font-extrabold text-navy">পেজটি খুঁজে পাওয়া যায়নি</h1>
      <p className="max-w-sm text-sm text-muted">The page you are looking for does not exist or has been moved.</p>
      <ButtonLink href="/">Back to home</ButtonLink>
    </main>
  );
}
