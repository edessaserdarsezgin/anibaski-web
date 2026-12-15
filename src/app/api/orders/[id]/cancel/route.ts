import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notifyCancelRequested } from "@/lib/notify";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const { data: order } = await supabase
    .from("orders")
    .select('"userId", "addressId", status')
    .eq("id", id)
    .single();

  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Sipariş bulunamadı" }, { status: 404 });
  }
  if (order.status !== "PENDING") {
    return NextResponse.json({ error: "Yalnızca beklemedeki siparişler iptal edilebilir" }, { status: 400 });
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("orders").update({ status: "CANCEL_REQUESTED" }).eq("id", id);
  if (error) {
    console.error("[orders/cancel] hata:", error);
    return NextResponse.json({ error: "İptal talebi oluşturulamadı" }, { status: 500 });
  }

  notifyCancelRequested({ orderId: id, userId: user.id, addressId: order.addressId ?? null })
    .catch((e) => console.error("[orders/cancel] bildirim:", e));

  return NextResponse.json({ ok: true });
}
