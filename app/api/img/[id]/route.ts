import { sql } from "@/lib/db";

export async function GET(_req: Request, ctx: RouteContext<"/api/img/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const rows = await sql`select mime, b64 from images where id = ${id}`;
  if (!rows[0]) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(rows[0].b64 as string, "base64"), {
    headers: { "content-type": rows[0].mime as string, "cache-control": "public, max-age=31536000, immutable" },
  });
}
