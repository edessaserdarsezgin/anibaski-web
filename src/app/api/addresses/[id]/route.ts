import { NextRequest, NextResponse } from "next/server";
import { toStoredPhone, PHONE_ERROR } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { resolveAddressLocation } from "@/lib/shipping/addressLocation";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // Sadece kendi adresini silebilir
  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", id)
    .eq("userId", user.id);

  if (error) {
    console.error("[addresses] işlem hatası:", error);
    return NextResponse.json({ error: "Adres işlemi başarısız" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const { title, fullName, phone, address, city, district, zip, cityCode } = body;
  const loc = resolveAddressLocation({ city, cityCode, district });
  if (!loc.ok) return NextResponse.json({ error: loc.error }, { status: 400 });
  const storedPhone = toStoredPhone(phone);
  if (!storedPhone) return NextResponse.json({ error: PHONE_ERROR }, { status: 400 });

  const { data, error } = await supabase
    .from("addresses")
    .update({ title, fullName, phone: storedPhone, address, city, district: loc.district, zip: zip || null, city_code: loc.city_code })
    .eq("id", id)
    .eq("userId", user.id)
    .select()
    .single();

  if (error) {
    console.error("[addresses] işlem hatası:", error);
    return NextResponse.json({ error: "Adres işlemi başarısız" }, { status: 500 });
  }
  return NextResponse.json(data);
}
