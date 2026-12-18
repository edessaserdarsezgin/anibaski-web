import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { normalizeTemplate } from "@/lib/export/template";
import { toRow } from "@/lib/export/store";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const t = normalizeTemplate(await req.json().catch(() => null));
  if (typeof t === "string") return NextResponse.json({ error: t }, { status: 400 });
  const { data, error } = await admin.supabase.from("export_templates").update(toRow(t)).eq("id", id).select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Şablon bulunamadı." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const { error } = await admin.supabase.from("export_templates").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
