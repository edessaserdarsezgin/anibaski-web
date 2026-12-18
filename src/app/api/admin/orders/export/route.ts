import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getTemplate } from "@/lib/export/store";
import { loadExportOrders } from "@/lib/export/orders";
import { renderTemplate } from "@/lib/export/template";
import { buildXlsx } from "@/lib/export/xlsx";
import { slugify } from "@/lib/slug";

// Seçili siparişler → seçilen şablonla Excel. Uyarılar ve dışarıda kalanlar X-Export-Warnings başlığında.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { ids, templateId } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === "string") || typeof templateId !== "string") {
    return NextResponse.json({ error: "Sipariş ve şablon seçin." }, { status: 400 });
  }
  const template = await getTemplate(templateId);
  if (!template) return NextResponse.json({ error: "Şablon bulunamadı." }, { status: 404 });

  const { orders, skipped } = await loadExportOrders(ids);
  if (!orders.length) return NextResponse.json({ error: "Seçili siparişlerden hiçbiri aktarılamaz.", skipped }, { status: 422 });

  const { rows, warnings } = renderTemplate(template, orders);
  const file = await buildXlsx(template.sheetName, rows);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const report = { title: template.name, unit: "sipariş", count: orders.length, warnings, skipped };
  return new NextResponse(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${slugify(template.name) || "siparisler"}-${day}.xlsx"`,
      "X-Export-Warnings": encodeURIComponent(JSON.stringify(report)),
      "Cache-Control": "no-store",
    },
  });
}
