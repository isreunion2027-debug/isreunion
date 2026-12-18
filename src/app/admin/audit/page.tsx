import type { Metadata } from "next";
import { Empty, PageHeader, Pagination, TableWrap, fmtDate } from "@/components/admin/ui";
import { listAuditLog } from "@/modules/admin/admin-users.service";
import { pageSchema } from "@/modules/admin/admin.validation";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Audit log" };

const GROUPS = ["", "payment.", "registration.", "settings.", "admin.", "auth."] as const;

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requirePagePermission("audit.view");
  const sp = await searchParams;
  const q = (GROUPS as readonly string[]).includes(String(sp.q)) ? String(sp.q) : "";
  const page = pageSchema.parse(sp.page);
  const { rows, total, pages } = await listAuditLog({ q, page });

  return (
    <div className="max-w-6xl">
      <PageHeader eyebrow="Audit" title="Audit log">
        <span className="text-sm text-muted">{total} টি</span>
      </PageHeader>
      <nav aria-label="Filter" className="mb-4 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <a
            key={g || "all"}
            href={g ? `/admin/audit?q=${g}` : "/admin/audit"}
            aria-current={g === q ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-xs font-extrabold ${g === q ? "border-navy bg-navy text-white" : "border-line bg-white text-navy"}`}
          >
            {g ? g.slice(0, -1) : "all"}
          </a>
        ))}
      </nav>
      {rows.length === 0 ? (
        <Empty>কিছু নেই।</Empty>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th>Time</th>
              <th>Who</th>
              <th>Action</th>
              <th>Target</th>
              <th>Details</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap text-xs text-muted">{fmtDate(r.createdAt)}</td>
                <td className="text-xs">{r.actor ? r.actor.name : <span className="text-muted">—</span>}</td>
                <td className="font-mono text-xs font-bold">{r.action}</td>
                <td className="font-mono text-xs text-muted">{r.targetType ? `${r.targetType}:${r.targetId ?? ""}` : "—"}</td>
                <td className="max-w-[360px]">
                  {r.metadata ? (
                    <code className="block whitespace-pre-wrap break-all text-[11px] text-ink">{JSON.stringify(r.metadata)}</code>
                  ) : null}
                </td>
                <td className="font-mono text-xs text-muted">{r.ipAddress ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination base="/admin/audit" page={page} pages={pages} params={q ? { q } : {}} />
    </div>
  );
}
