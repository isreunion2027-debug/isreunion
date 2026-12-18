import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { CreateAdminForm } from "@/components/admin/create-admin-form";
import { Card, PageHeader, StatusBadge, inputClass } from "@/components/admin/ui";
import { listAdmins } from "@/modules/admin/admin-users.service";
import { ROLE_LABELS, ROLES } from "@/modules/authentication/permissions";
import {
  changeRoleAction,
  disableAdminAction,
  enableAdminAction,
  resetTwoFactorAction,
  revokeSessionsAction,
} from "@/server/actions/admin/users.actions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Admins" };

export default async function AdminUsersPage() {
  const me = await requirePagePermission("users.manage");
  const admins = await listAdmins();

  return (
    <div className="max-w-5xl">
      <PageHeader eyebrow="Admins" title="Admin users" />

      <Card title="নতুন admin" className="mb-6">
        <CreateAdminForm />
      </Card>

      <div className="grid gap-4">
        {admins.map((a) => {
          const self = a.id === me.id;
          return (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-extrabold text-navy">
                    {a.name} {self ? <span className="text-xs font-bold text-muted">(আপনি)</span> : null}
                  </div>
                  <div className="text-sm text-muted">{a.email}</div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-cream px-2.5 py-0.5 font-bold text-navy">{ROLE_LABELS[a.role]}</span>
                    <span className={a.twoFactorEnabled ? "text-emerald-700" : "text-amber-700"}>
                      {a.twoFactorEnabled ? "2FA on" : "2FA not set up"}
                    </span>
                    <span className="text-muted">{a.activeSessions} active session</span>
                    {a.banned ? <StatusBadge status="CANCELLED" /> : null}
                  </div>
                  {a.banned && a.banReason ? <div className="mt-1 text-xs text-red-700">Disabled: {a.banReason}</div> : null}
                </div>
              </div>

              {!self ? (
                <div className="mt-4 flex flex-wrap items-start gap-3 border-t border-line pt-4">
                  <ActionForm action={changeRoleAction} label={`Change role of ${a.email}`} className="flex gap-2">
                    <input type="hidden" name="userId" value={a.id} />
                    <select name="role" defaultValue={a.role} aria-label="Role" className={`${inputClass} w-44`}>
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <SubmitButton variant="ghost">Set role</SubmitButton>
                  </ActionForm>

                  <ActionForm action={revokeSessionsAction} label={`Sign out ${a.email}`} confirm="সব ডিভাইস থেকে sign out করাবেন?">
                    <input type="hidden" name="userId" value={a.id} />
                    <SubmitButton variant="ghost">Sign out everywhere</SubmitButton>
                  </ActionForm>

                  {a.twoFactorEnabled ? (
                    <ActionForm
                      action={resetTwoFactorAction}
                      label={`Reset 2FA of ${a.email}`}
                      confirm="2FA reset করবেন? শুধু তখনই করুন যখন নিশ্চিত যে ইনিই ফোন হারিয়েছেন।"
                    >
                      <input type="hidden" name="userId" value={a.id} />
                      <SubmitButton variant="ghost">Reset 2FA</SubmitButton>
                    </ActionForm>
                  ) : null}

                  {a.banned ? (
                    <ActionForm action={enableAdminAction} label={`Enable ${a.email}`}>
                      <input type="hidden" name="userId" value={a.id} />
                      <SubmitButton variant="ghost">Enable</SubmitButton>
                    </ActionForm>
                  ) : (
                    <ActionForm
                      action={disableAdminAction}
                      label={`Disable ${a.email}`}
                      confirm="এই admin-কে নিষ্ক্রিয় করবেন? সাথে সাথে sign out হয়ে যাবেন।"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="userId" value={a.id} />
                      <input name="reason" required minLength={3} maxLength={200} placeholder="কারণ" aria-label="Disable reason" className={`${inputClass} w-40`} />
                      <SubmitButton variant="danger">Disable</SubmitButton>
                    </ActionForm>
                  )}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
