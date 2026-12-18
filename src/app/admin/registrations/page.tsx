import type { Metadata } from "next";
import Link from "next/link";
import { Empty, FilterTabs, PageHeader, Pagination, PROVIDER_LABEL, SearchBox, StatusBadge, TableWrap, fmtDate } from "@/components/admin/ui";
import { formatTaka } from "@/lib/utils";
import { listRegistrations } from "@/modules/admin/admin-registration.service";
import { REGISTRATION_FILTERS, pageSchema, searchSchema, type RegistrationFilter } from "@/modules/admin/admin.validation";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Registrations" };

export default async function AdminRegistrationsPage({ searchParams }: PageProps<"/admin/registrations">) {
  await requirePagePermission("registrations.view");
  const sp = await searchParams;
  const status: RegistrationFilter = (REGISTRATION_FILTERS as readonly string[]).includes(String(sp.status))
    ? (sp.status as RegistrationFilter)
    : "ALL";
  const q = searchSchema.parse(typeof sp.q === "string" ? sp.q : "");
  const page = pageSchema.parse(sp.page);
  const { rows, total, pages } = await listRegistrations({ filter: status, q, page });

  return (
    <div className="max-w-6xl">
      <PageHeader eyebrow="Registrations" title="রেজিস্ট্রেশন">
        <span className="text-sm text-muted">{total} টি</span>
      </PageHeader>
      <FilterTabs base="/admin/registrations" current={status} options={REGISTRATION_FILTERS} q={q} />
      <SearchBox base="/admin/registrations" status={status} q={q} placeholder="Code, phone, নাম, batch বা email" />

      {rows.length === 0 ? (
        <Empty>কিছু পাওয়া যায়নি।</Empty>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Phone</th>
              <th>People</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/admin/registrations/${r.id}`} className="font-mono font-bold text-navy hover:underline">
                    {r.registrationCode}
                  </Link>
                </td>
                <td>
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-xs text-muted">
                    {r.batch} · {r.department}
                  </div>
                </td>
                <td className="font-mono">{r.phone}</td>
                <td>{r.guestCount}</td>
                <td>{formatTaka(r.totalAmount)}</td>
                <td>
                  {r.payments[0] ? (
                    <span className="text-xs">
                      {PROVIDER_LABEL[r.payments[0].provider]} <StatusBadge status={r.payments[0].status} />
                    </span>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td className="whitespace-nowrap text-xs text-muted">{fmtDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination base="/admin/registrations" page={page} pages={pages} params={{ status, ...(q ? { q } : {}) }} />
    </div>
  );
}
