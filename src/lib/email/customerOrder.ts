// Müşteriye giden sipariş e-postaları (alındı, durum, iptal) — ortak şablon: ./send.ts
import { emailLayout, escapeHtml, siteUrl, tl } from "./send";
import type { NotifyOrder } from "@/lib/notify/orderData";

const hello = (name: string | null) => `<p style="margin:0 0 16px">Merhaba ${escapeHtml(name?.trim() || "değerli müşterimiz")},</p>`;
const orderLink = (id: string) => ({ label: "Siparişimi görüntüle", href: `${siteUrl()}/siparisler/${id}` });

export function orderConfirmationEmail(o: NotifyOrder): { subject: string; html: string } {
  const rows = o.items.map((it) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #ece8e1;vertical-align:top">
        ${escapeHtml(it.productName)}${it.variants ? `<br><span style="font-size:13px;color:#4d5270">${escapeHtml(it.variants)}</span>` : ""}
        ${it.uploadedImages.length ? `<br><span style="font-size:13px;color:#4d5270">${it.uploadedImages.length} fotoğraf yüklendi</span>` : ""}
      </td>
      <td style="padding:10px 0 10px 12px;border-bottom:1px solid #ece8e1;text-align:right;white-space:nowrap;vertical-align:top">
        ${it.quantity > 1 ? `${it.quantity} × ${tl(it.unitPrice)}<br>` : ""}<strong>${tl(it.unitPrice * it.quantity)}</strong>
      </td>
    </tr>`).join("");

  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;color:#4d5270">${label}</td><td style="padding:4px 0;text-align:right${strong ? ";font-weight:700;font-size:17px" : ""}">${value}</td></tr>`;

  const totals = [
    line("Ara toplam", tl(o.subtotal)),
    o.discountAmount ? line(`İndirim${o.discountCode ? ` (${escapeHtml(o.discountCode)})` : ""}`, `−${tl(o.discountAmount)}`) : "",
    line("Kargo", o.shippingFee === 0 ? "Ücretsiz" : tl(o.shippingFee)),
    o.codFee > 0 ? line("Kapıda ödeme hizmet bedeli", tl(o.codFee)) : "",
    line("Toplam", tl(o.total), true),
  ].join("");

  const payment = o.paymentMethod === "cod"
    ? "Ödemeyi siparişiniz teslim edilirken kapıda yapacaksınız."
    : "Ödemeniz kartınızdan alındı.";

  const a = o.address;
  const body = `
    ${hello(o.customer.fullName)}
    <p style="margin:0 0 20px">Siparişiniz bize ulaştı, teşekkür ederiz. ${payment}</p>
    ${o.orderNote ? `<p style="margin:0 0 20px;padding:14px 16px;background:#fdfbf7;border:1px solid #ece8e1;border-radius:12px">${escapeHtml(o.orderNote)}</p>` : ""}
    <table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">${rows}</table>
    <table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px;margin-top:12px">${totals}</table>
    ${a ? `<p style="margin:24px 0 0;font-size:14px"><strong>Teslimat adresi</strong><br>${escapeHtml(a.fullName)}<br>${escapeHtml(a.address)}<br>${escapeHtml(a.district)} / ${escapeHtml(a.city)}</p>` : ""}
    <p style="margin:24px 0 0;font-size:13px;color:#4d5270">Siparişiniz <a href="${siteUrl()}/politikalar/mesafeli-satis-sozlesmesi" style="color:#b15336">Mesafeli Satış Sözleşmesi</a> kapsamındadır. Kişiye özel üretilen ürünlerde cayma hakkı bulunmaz; baskı kusurunda ücretsiz yeniden basarız.</p>`;

  return {
    subject: `Siparişiniz alındı — #${o.orderNo} | AnıBaskı`,
    html: emailLayout({ heading: "Siparişiniz alındı", subheading: `Sipariş #${o.orderNo}`, body, cta: orderLink(o.id) }),
  };
}

const STATUS_TEXT = {
  PREPARING: { subject: "Siparişiniz hazırlanıyor", text: "Siparişinizi hazırlamaya başladık. Kargoya verdiğimizde takip kodunu ayrıca göndereceğiz." },
  DELIVERED: { subject: "Siparişiniz teslim edildi", text: "Siparişiniz teslim edildi. Baskılarınızı güzel günlerde kullanmanızı dileriz. Ürünü sitemizde değerlendirirseniz çok seviniriz." },
  CANCELLED: { subject: "Siparişiniz iptal edildi", text: "Siparişiniz iptal edildi. Kartla ödeme yaptıysanız iade, bankanıza bağlı olarak birkaç iş günü içinde hesabınıza yansır." },
} as const;
export type StatusMailKey = keyof typeof STATUS_TEXT;

export function statusEmail(p: { orderId: string; orderNo: string; name: string | null; status: StatusMailKey }) {
  const s = STATUS_TEXT[p.status];
  return {
    subject: `${s.subject} — #${p.orderNo} | AnıBaskı`,
    html: emailLayout({ heading: s.subject, subheading: `Sipariş #${p.orderNo}`, body: `${hello(p.name)}<p style="margin:0">${s.text}</p>`, cta: orderLink(p.orderId) }),
  };
}

const CANCEL_TEXT = {
  requested: { subject: "İptal talebiniz alındı", text: "İptal talebiniz bize ulaştı. İnceleyip en kısa sürede size dönüş yapacağız." },
  approved: { subject: "İptal talebiniz onaylandı", text: "İptal talebiniz onaylandı ve siparişiniz iptal edildi. Kartla ödeme yaptıysanız iade, bankanıza bağlı olarak birkaç iş günü içinde hesabınıza yansır." },
  rejected: { subject: "İptal talebiniz sonuçlandı", text: "İptal talebinizi bu aşamada karşılayamadık; siparişiniz hazırlanmaya devam ediyor. Sorunuz olursa bize yazabilirsiniz." },
} as const;
export type CancelMailKey = keyof typeof CANCEL_TEXT;

export function cancelEmail(p: { orderId: string; orderNo: string; name: string | null; kind: CancelMailKey }) {
  const s = CANCEL_TEXT[p.kind];
  return {
    subject: `${s.subject} — #${p.orderNo} | AnıBaskı`,
    html: emailLayout({ heading: s.subject, subheading: `Sipariş #${p.orderNo}`, body: `${hello(p.name)}<p style="margin:0">${s.text}</p>`, cta: orderLink(p.orderId) }),
  };
}

/** Yöneticiye: müşteri iptal istedi. */
export function adminCancelRequestEmail(p: { orderId: string; orderNo: string; customerName: string }) {
  return {
    subject: `İptal talebi — #${p.orderNo}`,
    html: emailLayout({
      heading: "Yeni iptal talebi",
      subheading: `Sipariş #${p.orderNo}`,
      body: `<p style="margin:0">${escapeHtml(p.customerName)} siparişi için iptal talebinde bulundu. Onaylamak ya da reddetmek için siparişler sayfasından durumu değiştirin.</p>`,
      cta: { label: "Siparişleri aç", href: `${siteUrl()}/admin/siparisler?status=CANCEL_REQUESTED` },
    }),
  };
}

/** Müşteriye: kartına iade yapıldı (tam ya da kısmi). */
export function refundEmail(p: { orderId: string; orderNo: string; name: string | null; amount: number; full: boolean }) {
  const what = p.full ? "Siparişinizin ödemesi" : "Siparişinizin ödemesinin bir kısmı";
  return {
    subject: `Ücret iadeniz yapıldı — #${p.orderNo} | AnıBaskı`,
    html: emailLayout({
      heading: "Ücret iadeniz yapıldı",
      subheading: `Sipariş #${p.orderNo}`,
      body: `${hello(p.name)}<p style="margin:0 0 12px">${what} için <strong>${tl(p.amount)}</strong> tutarında iadeyi kartınıza gönderdik.</p><p style="margin:0">İadenin hesabınıza ya da kart ekstrenize yansıması bankanıza bağlı olarak 2–10 iş günü sürebilir. Sorunuz olursa bize yazabilirsiniz.</p>`,
      cta: orderLink(p.orderId),
    }),
  };
}
