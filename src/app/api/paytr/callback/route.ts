import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { sendOrderNotification } from "@/lib/email/orderNotification";
import { notifyOrderCreated } from "@/lib/whatsapp/notify";
import { collectOrderNotes } from "@/lib/orderNote";
import { grantOrderCredits, creditBaseOf, spendCredits } from "@/lib/studioCredits";
import crypto from "crypto";

// PayTR callback URL'si — session/auth koruması olmadan erişilebilir olmalı
export async function POST(req: NextRequest) {
  const formData = await req.formData();

  const merchantOid = formData.get("merchant_oid") as string;
  const status      = formData.get("status") as string;
  const totalAmount = formData.get("total_amount") as string;
  const hash        = formData.get("hash") as string;

  if (!merchantOid || !status || !totalAmount || !hash) {
    return new Response("MISSING_PARAMS", { status: 400 });
  }

  const merchantKey  = process.env.PAYTR_MERCHANT_KEY!.trim();
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT!.trim();

  // Hash doğrulama — sahte callback'lere karşı
  const expectedHash = crypto
    .createHmac("sha256", merchantKey)
    .update(merchantOid + merchantSalt + status + totalAmount)
    .digest("base64");

  if (hash !== expectedHash) {
    console.error("[PayTR callback] Hash uyuşmazlığı", { merchantOid });
    return new Response("HASH_MISMATCH", { status: 400 });
  }

  // merchant_oid tireli UUID'e dönüştür (token'da tireler kaldırılmıştı)
  const hex = merchantOid.replace(/-/g, "");
  const orderId = `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;

  const adminClient = createAdminClient();

  if (status === "success") {
    // status: PENDING bırakılır (admin onaylayıp PREPARING'e çekecek)
    // paymentStatus: paid → ödeme onaylandı, üretim henüz başlamadı
    // Idempotency: yalnızca henüz ödenmemiş siparişi güncelle. PayTR, OK yanıtını geç
    // alırsa callback'i tekrar gönderir; sipariş zaten 'paid' ise hiçbir satır dönmez →
    // yan etkiler (kredi grant + kupon sayacı + bildirim) TEKRAR çalışmaz.
    const { data: updatedRows, error: updateErr } = await adminClient
      .from("orders")
      .update({ paymentStatus: "paid", paymentRef: merchantOid })
      .eq("id", orderId)
      .or("paymentStatus.is.null,paymentStatus.neq.paid")
      .select("id");
    if (updateErr) console.error("[PayTR callback] update error:", updateErr);
    if (!updatedRows || updatedRows.length === 0) {
      // Zaten işlenmiş (tekrar/eşzamanlı callback) ya da sipariş yok → no-op, OK dön.
      return new Response("OK", { status: 200 });
    }

    // Ödeme onaylandı → bildirim gönder
    const { data: order } = await adminClient
      .from("orders")
      .select(`id, total, subtotal, "shippingFee", discount_code, discount_amount, "userId", "addressId", credits_used`)
      .eq("id", orderId)
      .single();

    if (order) {
      // Sipariş kredisi: kademeli, kargo hariç indirim sonrası tutara göre (callback'i bozmasın diye try/catch)
      try {
        await grantOrderCredits(order.userId, creditBaseOf(order), orderId);
        // Kredi baskı: harcanan kredi ödeme onayında düşülür (callback idempotent → bir kez)
        if (order.credits_used > 0) await spendCredits(order.userId, order.credits_used);
      } catch (err) {
        console.error("[PayTR callback] grantOrderCredits:", err);
      }

      const [{ data: address }, { data: orderItems }, { data: profile }] = await Promise.all([
        adminClient.from("addresses").select("fullName, phone, address, district, city").eq("id", order.addressId).single(),
        adminClient.from("order_items").select("quantity, unitPrice, uploadedImages, variantSelections, product:products(name, order_note)").eq("orderId", orderId),
        adminClient.from("profiles").select("email, fullName, phone, phone_verified, notify_delivery_contact").eq("id", order.userId).single(),
      ]);

      // Kupon used_count'u ödeme onayı sonrası atomik artır; limit dolunca pasife al
      // (callback idempotent — paymentStatus.neq.paid koruması sayesinde bir kez çalışır)
      if (order.discount_code) {
        await adminClient.rpc("increment_coupon_use", { p_code: order.discount_code });
      }

      const itemsText = (orderItems ?? []).map((item) => {
        const p = item.product as { name: string } | { name: string }[] | null;
        const name = (Array.isArray(p) ? p[0]?.name : p?.name) ?? "Ürün";
        const vs = item.variantSelections as Record<string, string> | null;
        const variants = vs && Object.keys(vs).length > 0
          ? " (" + Object.entries(vs).map(([k, v]) => `${k}: ${v}`).join(", ") + ")"
          : "";
        const unitPrice = Number(item.unitPrice).toLocaleString("tr-TR");
        const lineTotal = (Number(item.unitPrice) * item.quantity).toLocaleString("tr-TR");
        const priceStr = item.quantity > 1 ? `${unitPrice} ₺ × ${item.quantity} = ${lineTotal} ₺` : `${lineTotal} ₺`;
        return `• ${name}${variants}: ${priceStr}`;
      }).join("\n");

      const orderNote = collectOrderNotes((orderItems ?? []).map((item) => {
        const p = item.product as { order_note: string | null } | { order_note: string | null }[] | null;
        return Array.isArray(p) ? p[0]?.order_note : p?.order_note;
      }));

      const notifyPayload = {
        orderNo: orderId.slice(0, 8).toUpperCase(),
        subtotal: Number(order.subtotal),
        shippingFee: Number(order.shippingFee),
        total: Number(order.total),
        items: itemsText,
        discountCode: order.discount_code ?? null,
        discountAmount: order.discount_amount ? Number(order.discount_amount) : null,
        orderNote,
      };

      const recipients = new Set<string>();
      // Yalnız DOĞRULANMIŞ kendi telefonuna bildirim
      if (profile?.phone && profile.phone_verified) recipients.add(profile.phone);
      if (profile?.notify_delivery_contact && address?.phone) recipients.add(address.phone);

      recipients.forEach((phone) => notifyOrderCreated({ phone, ...notifyPayload }));

      if (profile?.email) {
        sendOrderNotification({
          orderId,
          customerEmail: profile.email,
          customerName: profile.fullName ?? null,
          items: (orderItems ?? []).map((item) => {
            const p = item.product as { name: string } | { name: string }[] | null;
            return {
              productName: (Array.isArray(p) ? p[0]?.name : p?.name) ?? "Ürün",
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
              uploadedImages: (item.uploadedImages as string[]) ?? [],
            };
          }),
          subtotal: Number(order.subtotal),
          shippingFee: Number(order.shippingFee),
          total: Number(order.total),
          shippingAddress: address ?? { fullName: "", phone: "", address: "", district: "", city: "" },
          discountCode: order.discount_code ?? null,
          discountAmount: order.discount_amount ? Number(order.discount_amount) : null,
          orderNote,
        }).catch((err) => console.error("[orderNotification]", err));
      }
    }
  } else {
    await adminClient
      .from("orders")
      .update({ paymentStatus: "failed" })
      .eq("id", orderId);
    // Başarısız ödeme bildirimi gönderilmiyor — PayTR/banka iframe'de kullanıcıya gösteriyor
  }

  // PayTR "OK" yanıtı bekler — farklı bir şey dönerse 1 dk sonra tekrar dener
  return new Response("OK", { status: 200 });
}
