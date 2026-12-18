// Excel şablonlarının veritabanı karşılığı (sunucu).
import { createAdminClient } from "@/lib/supabase/server";
import type { ExportTemplate, TemplateColumn } from "./template";

type Row = { id: string; name: string; kind: ExportTemplate["kind"]; sheet_name: string; row_mode: ExportTemplate["rowMode"]; extra_rows: number; columns: TemplateColumn[]; is_active: boolean };
const COLS = "id, name, kind, sheet_name, row_mode, extra_rows, columns, is_active";

const fromRow = (r: Row): ExportTemplate & { id: string } => ({
  id: r.id, name: r.name, kind: r.kind, sheetName: r.sheet_name, rowMode: r.row_mode, extraRows: r.extra_rows, columns: r.columns ?? [], isActive: r.is_active,
});
export const toRow = (t: ExportTemplate) => ({
  name: t.name, kind: t.kind, sheet_name: t.sheetName, row_mode: t.rowMode, extra_rows: t.extraRows, columns: t.columns, is_active: t.isActive,
  updated_at: new Date().toISOString(),
});

export async function listTemplates(activeOnly = false) {
  let q = createAdminClient().from("export_templates").select(COLS).order("sort_order").order("name");
  if (activeOnly) q = q.eq("is_active", true);
  const { data } = await q;
  return ((data ?? []) as Row[]).map(fromRow);
}

export async function getTemplate(id: string) {
  const { data } = await createAdminClient().from("export_templates").select(COLS).eq("id", id).maybeSingle();
  return data ? fromRow(data as Row) : null;
}
