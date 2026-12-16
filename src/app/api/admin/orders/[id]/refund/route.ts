import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { refundOrder, resolvePendingRefund } from "@/lib/orders/refund";
import { parseRefundAmount, REFUND_REASON_MAX, REFUND_REASON_MIN } from "@/lib/refund";

const STATUS = { success: 200, rejected: 422, pending: 202, invalid: 400 } as const;

// Kartla ödenmiş siparişe PayTR üzerinden (tam/kısmi) iade.
// Tutar sınırı, çift tık ve eşzamanlı istek koruması DB'de (reserve_order_refund).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;

  const body = (await req.json().catch(() => null)) as { amount?: unknown; reason?: unknown } | null;
  const amount = typeof body?.amount === "string" || typeof body?.amount === "number" ? parseRefundAmount(body.amount) : null;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (amount === null || amount <= 0) return NextResponse.json({ error: "Geçerli bir tutar girin (örnek: 249,80)." }, { status: 400 });
  if (reason.length < REFUND_REASON_MIN || reason.length > REFUND_REASON_MAX) {
    return NextResponse.json({ error: `İade sebebi ${REFUND_REASON_MIN}–${REFUND_REASON_MAX} karakter olmalı.` }, { status: 400 });
  }

  const result = await refundOrder({ orderId: id, amount, reason, adminId: admin.user.id });
  revalidatePath(`/siparisler/${id}`);
  revalidatePath("/admin/siparisler");
  return NextResponse.json(result.ok ? { ok: true } : { error: result.message, state: result.state }, { status: STATUS[result.state] });
}

// Beklemede kalan (PayTR cevabı alınamamış) iadeyi elle sonuçlandırma.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;

  const body = (await req.json().catch(() => null)) as { refundId?: unknown; outcome?: unknown } | null;
  if (typeof body?.refundId !== "string" || (body.outcome !== "success" && body.outcome !== "failed")) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }
  const result = await resolvePendingRefund({ orderId: id, refundId: body.refundId, success: body.outcome === "success", adminId: admin.user.id });
  revalidatePath(`/siparisler/${id}`);
  revalidatePath("/admin/siparisler");
  return NextResponse.json(result.ok ? { ok: true } : { error: result.message }, { status: result.ok ? 200 : 400 });
}
