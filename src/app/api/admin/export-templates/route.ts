import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { normalizeTemplate } from "@/lib/export/template";
import { listTemplates, toRow } from "@/lib/export/store";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(await listTemplates());
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const t = normalizeTemplate(await req.json().catch(() => null));
  if (typeof t === "string") return NextResponse.json({ error: t }, { status: 400 });
  const { data, error } = await admin.supabase.from("export_templates").insert(toRow(t)).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id }, { status: 201 });
}
