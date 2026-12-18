import { db } from "@/lib/db";
import { requireApiPermission } from "@/server/dal/auth.dal";
import { readPhoto } from "@/server/services/storage.service";

/**
 * A member's photo, for admins only. Looked up by registration id — the storage key is never taken
 * from the URL. Photos are private: never cached by the browser or any proxy.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/registrations/[id]/photo">) {
  await requireApiPermission("registrations.view");
  const { id } = await ctx.params;

  const reg = await db().registration.findUnique({ where: { id }, select: { photoPath: true } });
  const photo = reg?.photoPath ? await readPhoto(reg.photoPath) : null;
  if (!photo) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

  return new Response(new Uint8Array(photo), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
