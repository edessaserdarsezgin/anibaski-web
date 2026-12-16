// Bildirim merkezi: sayfalar yalnız "ne oldu"yu söyler; hangi kanaldan gideceğine
// admin › Bildirimler ayarı karar verir (./settings). Bildirimler akışı ASLA bozmaz:
// her gönderim kendi hatasını yakalar ve loglar.
import { createAdminClient } from "@/lib/supabase/server";
import { getNotificationSettings, channelsFor, type NotifyEvent, type Channels } from "./settings";
import { loadNotifyOrder, orderNoOf, type NotifyOrder } from "./orderData";
import { sendEmail } from "@/lib/email/send";
import { orderConfirmationEmail, statusEmail, cancelEmail, adminCancelRequestEmail, refundEmail, type StatusMailKey } from "@/lib/email/customerOrder";
import { sendOrderNotification } from "@/lib/email/orderNotification";
import { sendReviewNotification } from "@/lib/email/reviewNotification";
import { sendQuestionNotification } from "@/lib/email/questionNotification";
import { contactPhone, isMobilePhone } from "@/lib/phone";
import * as wa from "@/lib/whatsapp/notify";

const log = (where: string) => (e: unknown) => console.error(`[notify:${where}]`, e);

export async function channels(event: NotifyEvent): Promise<Channels> {
  return channelsFor(await getNotificationSettings(), event);
}

function waItemsText(o: NotifyOrder): string {
  return o.items.map((it) => {
    const name = `${it.productName}${it.variants ? ` (${it.variants})` : ""}`;
    const unit = it.unitPrice.toLocaleString("tr-TR");
    const line = (it.unitPrice * it.quantity).toLocaleString("tr-TR");
    return `• ${name}: ${it.quantity > 1 ? `${unit} ₺ × ${it.quantity} = ${line} ₺` : `${line} ₺`}`;
  }).join("\n");
}

/** Sipariş tamamlandı (kapıda ödeme: oluşturulunca; kart: PayTR onayında). */
export async function notifyOrderPlaced(orderId: string): Promise<void> {
  const o = await loadNotifyOrder(orderId);
  if (!o) return;
  const [cust, adm] = await Promise.all([channels("order_created"), channels("admin_new_order")]);
  const jobs: Promise<unknown>[] = [];

  if (cust.email && o.customer.email) {
    const m = orderConfirmationEmail(o);
    jobs.push(sendEmail({ to: o.customer.email, ...m }).catch(log("order-email")));
  }
  if (cust.whatsapp) {
    // Yalnız DOĞRULANMIŞ kendi telefonu (+ isterse teslim alan kişi) — yanlış numaraya gitmesin
    const phones = new Set<string>();
    if (o.customer.phone && o.customer.phoneVerified) phones.add(o.customer.phone);
    // Teslim alan kişiye yalnız cep numarası varsa (sabit hatta WhatsApp gitmez)
    if (o.customer.notifyDeliveryContact && isMobilePhone(o.address?.phone)) phones.add(o.address!.phone);
    phones.forEach((phone) => wa.notifyOrderCreated({
      phone, orderNo: o.orderNo, subtotal: o.subtotal, shippingFee: o.shippingFee, codFee: o.codFee,
      total: o.total, items: waItemsText(o), discountCode: o.discountCode, discountAmount: o.discountAmount, orderNote: o.orderNote,
    }));
  }
  if (adm.email) {
    jobs.push(sendOrderNotification({
      orderId: o.id,
      customerEmail: o.customer.email ?? "",
      customerName: o.customer.fullName,
      items: o.items.map((it) => ({ productName: it.variants ? `${it.productName} (${it.variants})` : it.productName, quantity: it.quantity, unitPrice: it.unitPrice, uploadedImages: it.uploadedImages })),
      subtotal: o.subtotal, shippingFee: o.shippingFee, codFee: o.codFee, total: o.total,
      shippingAddress: o.address
        ? { ...o.address, phone: contactPhone(o.address.phone, o.customer.phone) }
        : { fullName: "", phone: "", address: "", district: "", city: "" },
      discountCode: o.discountCode, discountAmount: o.discountAmount, orderNote: o.orderNote,
    }).catch(log("admin-order-email")));
  }
  await Promise.all(jobs);
}

async function customerContact(userId: string, addressId: string | null) {
  const db = createAdminClient();
  const [{ data: profile }, { data: address }] = await Promise.all([
    db.from("profiles").select(`email, "fullName", phone`).eq("id", userId).single(),
    addressId ? db.from("addresses").select("phone").eq("id", addressId).single() : Promise.resolve({ data: null }),
  ]);
  return {
    email: (profile?.email as string | null) ?? null,
    name: (profile?.fullName as string | null) ?? null,
    phone: (profile?.phone as string | null) || (address?.phone as string | null) || null,
  };
}

/** Durum değişikliği: hazırlanıyor / teslim / iptal; iptal talebinden çıkışta onay/ret. */
export async function notifyOrderStatus(p: { orderId: string; userId: string; addressId: string | null; prevStatus: string; status: string }): Promise<void> {
  const orderNo = orderNoOf(p.orderId);
  const fromRequest = p.prevStatus === "CANCEL_REQUESTED";
  const isStatusMail = ["PREPARING", "DELIVERED", "CANCELLED"].includes(p.status);
  if (!fromRequest && !isStatusMail) return;

  const event: NotifyEvent = fromRequest ? "cancel_result" : "status_update";
  const [ch, c] = await Promise.all([channels(event), customerContact(p.userId, p.addressId)]);
  const approved = p.status === "CANCELLED";

  if (ch.whatsapp && c.phone) {
    if (fromRequest) (approved ? wa.notifyCancelApproved : wa.notifyCancelRejected)({ phone: c.phone, orderNo });
    else wa.notifyStatusUpdate({ phone: c.phone, orderNo, status: p.status as StatusMailKey });
  }
  if (ch.email && c.email) {
    const mail = fromRequest
      ? cancelEmail({ orderId: p.orderId, orderNo, name: c.name, kind: approved ? "approved" : "rejected" })
      : statusEmail({ orderId: p.orderId, orderNo, name: c.name, status: p.status as StatusMailKey });
    await sendEmail({ to: c.email, ...mail }).catch(log("status-email"));
  }
}

/** Müşteri iptal istedi: müşteriye "alındı", yöneticiye haber. */
export async function notifyCancelRequested(p: { orderId: string; userId: string; addressId: string | null }): Promise<void> {
  const orderNo = orderNoOf(p.orderId);
  const [cust, adm, c] = await Promise.all([channels("cancel_requested"), channels("admin_cancel_request"), customerContact(p.userId, p.addressId)]);
  const customerName = c.name ?? "Müşteri";
  const jobs: Promise<unknown>[] = [];
  if (cust.whatsapp && c.phone) wa.notifyCancelRequested({ phone: c.phone, orderNo });
  if (cust.email && c.email) jobs.push(sendEmail({ to: c.email, ...cancelEmail({ orderId: p.orderId, orderNo, name: c.name, kind: "requested" }) }).catch(log("cancel-email")));
  if (adm.whatsapp) jobs.push(wa.notifyAdminCancelRequest({ orderNo, customerName }).catch(log("admin-cancel-wa")));
  const adminEmail = process.env.ADMIN_EMAIL;
  if (adm.email && adminEmail) jobs.push(sendEmail({ to: adminEmail, ...adminCancelRequestEmail({ orderId: p.orderId, orderNo, customerName }) }).catch(log("admin-cancel-email")));
  await Promise.all(jobs);
}

/** Ücret iade edildi (yalnız e-posta; WhatsApp şablonu yok). */
export async function notifyRefund(p: { orderId: string; amount: number }): Promise<void> {
  const ch = await channels("refund_done");
  if (!ch.email) return;
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select(`"userId", "addressId", total, refunded_amount`).eq("id", p.orderId).single();
  if (!o) return;
  const c = await customerContact(o.userId as string, (o.addressId as string | null) ?? null);
  if (!c.email) return;
  const full = Number(o.refunded_amount) >= Number(o.total);
  await sendEmail({ to: c.email, ...refundEmail({ orderId: p.orderId, orderNo: orderNoOf(p.orderId), name: c.name, amount: p.amount, full }) }).catch(log("refund-email"));
}

type ReviewPayload = { id: string; productName: string; productSlug: string; customerName: string | null; rating: number; title: string | null; body: string | null };
type QuestionPayload = { id: string; productName: string; productSlug: string; customerName: string | null; question: string };

/** Yeni yorum: e-posta + WhatsApp (başarılı WhatsApp işaretlenir; başarısızı notify-retry cron dener). */
export async function notifyNewReview(r: ReviewPayload): Promise<void> {
  const ch = await channels("admin_new_review");
  const { id, ...payload } = r;
  if (ch.email) await sendReviewNotification(payload).catch(log("review-email"));
  if (!ch.whatsapp) return;
  const adminPhone = await wa.getAdminPhone();
  if (adminPhone && await wa.notifyAdminNewReview(adminPhone, payload)) {
    await createAdminClient().from("product_reviews").update({ waNotifiedAt: new Date().toISOString() }).eq("id", id);
  }
}

export async function notifyNewQuestion(q: QuestionPayload): Promise<void> {
  const ch = await channels("admin_new_question");
  const { id, ...payload } = q;
  if (ch.email) await sendQuestionNotification(payload).catch(log("question-email"));
  if (!ch.whatsapp) return;
  const adminPhone = await wa.getAdminPhone();
  if (adminPhone && await wa.notifyAdminNewQuestion(adminPhone, payload)) {
    await createAdminClient().from("product_questions").update({ waNotifiedAt: new Date().toISOString() }).eq("id", id);
  }
}
