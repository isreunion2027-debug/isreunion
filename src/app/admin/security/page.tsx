import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/admin/change-password-form";
import { TwoFactorSetup } from "@/components/admin/two-factor-setup";
import { getCurrentAdmin } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Security" };

/** The only admin page reachable without 2FA: it is where 2FA gets turned on. */
export default async function AdminSecurityPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin-login");

  return (
    <div className="max-w-xl">
      <div className="eyebrow text-gold-dark">Security</div>
      <h1 className="mt-2 text-3xl font-extrabold text-navy">Two-factor authentication</h1>

      {admin.twoFactorEnabled ? (
        <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5 text-sm text-green-800">
          ✓ Two-factor চালু আছে। প্রতিবার লগইনে authenticator অ্যাপের কোড লাগবে।
          Backup code হারিয়ে গেলে বা ফোন বদলালে Super Admin-এর সাথে যোগাযোগ করুন।
        </div>
      ) : (
        <>
          <p className="mt-2 text-muted">
            Admin panel ব্যবহারের আগে two-factor চালু করা বাধ্যতামূলক। Google Authenticator, Microsoft
            Authenticator, 1Password বা যেকোনো TOTP অ্যাপ ব্যবহার করতে পারেন।
          </p>
          <TwoFactorSetup />
        </>
      )}

      {admin.twoFactorEnabled ? (
        <section className="mt-8 rounded-2xl border border-line bg-white p-6">
          <h2 className="mb-4 text-lg font-extrabold text-navy">পাসওয়ার্ড বদলান</h2>
          <ChangePasswordForm />
        </section>
      ) : null}
    </div>
  );
}
