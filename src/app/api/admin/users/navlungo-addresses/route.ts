import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { contactPhone } from "@/lib/phone";
import { addressKey, buildNavlungoAddressXlsx, navlungoAddressRow, type Cell } from "@/lib/shipping/navlungoExcel";

type AddrRow = { userId: string; fullName: string | null; phone: string | null; address: string | null; city: string | null; district: string | null; city_code: string | null };

// Seçili üyelerin kayıtlı adresleri → Navlungo alıcı adres defteri Excel'i (tekrarsız).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { userIds } = await req.json().catch(() => ({}));
  if (!Array.isArray(userIds) || !userIds.length || userIds.length > 1000 || !userIds.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "userIds gerekli" }, { status: 400 });
  }

  const db = createAdminClient();
  const [{ data: addresses }, { data: profiles }] = await Promise.all([
    db.from("addresses").select(`"userId", "fullName", phone, address, city, district, city_code`).in("userId", userIds),
    db.from("profiles").select(`id, email, "fullName", phone`).in("id", userIds),
  ]);
  const profile = new Map(((profiles ?? []) as { id: string; email: string | null; fullName: string | null; phone: string | null }[]).map((p) => [p.id, p]));

  const rows: Cell[][] = [];
  const warnings: { ref: string; messages: string[] }[] = [];
  const seen = new Set<string>();
  for (const a of (addresses ?? []) as AddrRow[]) {
    const input = {
      fullName: a.fullName ?? "", phone: contactPhone(a.phone, profile.get(a.userId)?.phone), address: a.address ?? "",
      city: a.city ?? "", district: a.district ?? "", city_code: a.city_code,
    };
    const key = addressKey(input);
    if (seen.has(key)) continue;
    seen.add(key);
    const row = navlungoAddressRow(input, profile.get(a.userId)?.email ?? null);
    rows.push(row.cells);
    if (row.warnings.length) warnings.push({ ref: input.fullName || "İsimsiz", messages: row.warnings });
  }

  // Adresi hiç olmayan seçili üyeler bilgi olarak döner
  const withAddress = new Set(((addresses ?? []) as AddrRow[]).map((a) => a.userId));
  const skipped = userIds
    .filter((id: string) => !withAddress.has(id))
    .map((id: string) => ({ ref: profile.get(id)?.fullName || profile.get(id)?.email || "Üye", reason: "kayıtlı adres yok" }));

  if (!rows.length) return NextResponse.json({ error: "Seçili üyelerin kayıtlı adresi yok", skipped }, { status: 422 });

  const file = await buildNavlungoAddressXlsx(rows);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  return new NextResponse(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="navlungo-uye-adresleri-${day}.xlsx"`,
      "X-Export-Warnings": encodeURIComponent(JSON.stringify({ title: "Navlungo adres Excel'i", unit: "adres", count: rows.length, warnings, skipped })),
      "Cache-Control": "no-store",
    },
  });
}
