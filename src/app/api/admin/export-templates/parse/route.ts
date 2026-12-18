import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { readXlsxHead } from "@/lib/export/xlsx";

// Örnek Excel → sayfa adı + ilk satırlar (şablon başlıklarını doldurmak için). Dosya saklanmaz.
export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Dosya seçin." }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Dosya 5 MB'tan büyük olamaz." }, { status: 400 });
  if (!/\.xlsx$/i.test(file.name)) return NextResponse.json({ error: "Yalnız .xlsx dosyası okunabilir (eski .xls değil)." }, { status: 400 });
  try {
    return NextResponse.json(await readXlsxHead(await file.arrayBuffer(), 6));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Excel okunamadı." }, { status: 400 });
  }
}
