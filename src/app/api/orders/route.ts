import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { sendOrderNotification } from "@/lib/email/orderNotification";
import { notifyOrderCreated } from "@/lib/whatsapp/notify";
import { collectOrderNotes } from "@/lib/orderNote";
import { getShippingSettings } from "@/lib/shipping";
import { computeItemUnitPrice, type DiscountFields } from "@/lib/pricing";
import { getActiveItemPromotions, getActiveCartAutoPromotions, validateCoupon, getDiscountStacking } from "@/lib/promotions";
import { cartPromoAmount, isDateValid } from "@/lib/promotionsCalc";
import { codAvailability } from "@/lib/cod";
import { isCreditPrint, creditsNeededFor, creditPrintProblem } from "@/lib/creditPrint";
import { getCreditStatus, spendCredits } from "@/lib/studioCredits";

type IncomingItem = {
  productId: string;
  productName?: string;
  variantSelections?: Record<string, { id?: string; label?: string } | unknown>;
  quantity: number;
  uploadedImages?: string[];
};

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  // DİKKAT: istemciden gelen subtotal/shippingFee/total/unitPrice GÜVENİLMEZ — sunucuda yeniden hesaplanır.
  const { shippingAddressId, billingAddressId, paymentMethod, items, discountCode, source } = body as {
    shippingAddressId?: string; billingAddressId?: string; paymentMethod?: string;
    items?: IncomingItem[]; discountCode?: string | null; source?: string;
  };

  if (!shippingAddressId) return NextResponse.json({ error: "Teslimat adresi gerekli" }, { status: 400 });
  if (!Array.isArray(items) || items.length === 0) return NextResponse.json({ error: "Sepet boş" }, { status: 400 });

  await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email!,
    fullName: user.user_metadata?.full_name ?? null,
  });

  // ── Sunucu-taraflı fiyat yeniden hesaplama (fiyat manipülasyonuna karşı) ──
  const adminDb = createAdminClient();
  const productIds = [...new Set(items.map((i) => i.productId).filter(Boolean))];
  const variantIds = [...new Set(
    items.flatMap((i) => Object.values(i.variantSelections ?? {}).map((v) => (v as { id?: string })?.id).filter(Boolean) as string[])
  )];

  const [{ data: products }, { data: variants }] = await Promise.all([
    adminDb.from("products").select('id, name, basePrice, "categoryId", discount_percent, discount_starts_at, discount_ends_at, isActive, cod_allowed, order_note').in("id", productIds),
    variantIds.length
      ? adminDb.from("product_variants").select("id, productId, priceAddon").in("id", variantIds)
      : Promise.resolve({ data: [] as { id: string; productId: string; priceAddon: number }[] }),
  ]);

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));

  // Katman A: aktif otomatik item indirimleri (ürün/kategori/tüm) — en iyisi kaleme uygulanır
  const itemPromos = await getActiveItemPromotions();

  const computedItems: { productId: string; categoryId: string | null; productName?: string; variantSelections: Record<string, unknown>; quantity: number; unitPrice: number; uploadedImages: string[] }[] = [];
  for (const item of items) {
    const product = productMap.get(item.productId);
    const creditLine = isCreditPrint(item.productId);
    // Kredi baskı ürünü vitrinde gizli (pasif) ama siparişte geçerli; fiyatı her zaman 0, adet 1 (fotoğraf başına 1 kredi)
    if (!product || (product.isActive === false && !creditLine)) {
      return NextResponse.json({ error: "Sepette geçersiz veya pasif ürün var." }, { status: 400 });
    }
    if (creditLine) {
      computedItems.push({
        productId: item.productId, categoryId: null, productName: item.productName,
        variantSelections: {}, quantity: 1, unitPrice: 0, uploadedImages: item.uploadedImages ?? [],
      });
      continue;
    }
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));

    let addons = 0;
    for (const sel of Object.values(item.variantSelections ?? {})) {
      const vid = (sel as { id?: string })?.id;
      if (!vid) continue;
      const v = variantMap.get(vid);
      if (v && v.productId === item.productId) addons += Number(v.priceAddon) || 0;
    }

    const fullUnit = Number(product.basePrice) + addons;
    const categoryId = (product as { categoryId?: string | null }).categoryId ?? null;
    // Katman A: ürün-seviyesi indirim (discount_percent) ile kategori/tüm otomatik promotion'dan İYİSİ
    const unitPrice = computeItemUnitPrice(fullUnit, product as unknown as DiscountFields, { productId: item.productId, categoryId }, itemPromos);

    computedItems.push({
      productId: item.productId,
      categoryId,
      productName: item.productName,
      variantSelections: (item.variantSelections as Record<string, unknown>) ?? {},
      quantity,
      unitPrice,
      uploadedImages: item.uploadedImages ?? [],
    });
  }

  // Kredi baskı: ücretli ürün şart + bakiye yetmeli (kredi, kapıda ödemede şimdi, kartta ödeme onayında düşülür)
  const creditsUsed = creditsNeededFor(computedItems);
  if (creditsUsed > 0) {
    const { balance } = await getCreditStatus(user.id);
    const problem = creditPrintProblem(computedItems, balance);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  const subtotal = Math.round(computedItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0) * 100) / 100;

  // Kargo + kapıda ödeme bedeli — ayarlardan (ücretsiz kargo eşiği indirim SONRASI hesaplanır, aşağıda)
  const ship = await getShippingSettings();
  if (paymentMethod === "cod") {
    const cod = codAvailability(
      ship.codEnabled,
      computedItems.map((it) => {
        const p = productMap.get(it.productId) as { name?: string; cod_allowed?: boolean | null } | undefined;
        return { name: p?.name ?? it.productName ?? "Ürün", cod_allowed: p?.cod_allowed ?? null };
      }),
    );
    if (!cod.available) return NextResponse.json({ error: cod.reason }, { status: 400 });
  }
  const codFee = paymentMethod === "cod" ? ship.codFee : 0;

  // Katman B — kupon (kod) vs sepet eşikli otomatik; müşteriye BÜYÜĞÜ uygulanır (çift indirim yok).
  // Kapsam-kısmi: yalnız eşleşen kalemlerin (Katman A sonrası) tutarına.
  const pricedItems = computedItems.map((it) => ({
    productId: it.productId, categoryId: it.categoryId, unitPrice: it.unitPrice, quantity: it.quantity,
  }));

  let couponAmount = 0;
  let couponWin: { id: string; code: string; usedCount: number; maxUses: number | null } | null = null;
  if (discountCode) {
    const res = await validateCoupon(discountCode, pricedItems, subtotal, user.id);
    if (res.ok) { couponAmount = res.amount; couponWin = { id: res.promo.id, code: res.promo.code!, usedCount: res.promo.usedCount, maxUses: res.promo.maxUses }; }
  }

  // Sepet eşikli (auto cart): koşul (min_subtotal, tarih) geçenlerden en yüksek tutar
  let autoAmount = 0;
  for (const p of await getActiveCartAutoPromotions()) {
    if (!isDateValid(p)) continue;
    if (p.minSubtotal && subtotal < p.minSubtotal) continue;
    const amt = cartPromoAmount(p, pricedItems);
    if (amt > autoAmount) autoAmount = amt;
  }

  // Çakışma modu: topla (her ikisi) veya en iyisi (max)
  const stacking = await getDiscountStacking();
  const couponApplied = !!couponWin && couponAmount > 0 && (stacking || couponAmount >= autoAmount);
  let discountAmount = stacking ? couponAmount + autoAmount : Math.max(couponAmount, autoAmount);
  discountAmount = Math.min(discountAmount, subtotal); // sepet altına inmesin
  let validatedCouponCode: string | null = null;
  if (couponApplied && couponWin) {
    validatedCouponCode = couponWin.code;
    // COD'da kupon sayacı hemen; kart yolunda PayTR callback'te artar. Atomik (yarış-güvenli).
    if (paymentMethod === "cod") {
      await createAdminClient().rpc("increment_coupon_use", { p_code: couponWin.code });
    }
  }

  // Ücretsiz kargo eşiği: kupon/sepet-eşikli indirim DÜŞÜLDÜKTEN sonraki tutara göre
  const discountedSubtotal = Math.round((subtotal - discountAmount) * 100) / 100;
  const baseShipping = discountedSubtotal >= ship.freeShippingThreshold ? 0 : ship.shippingFee;
  // Kargo ve kapıda-ödeme bedeli AYRI saklanır (sipariş özetinde ayrı gösterilir)
  const total = Math.round((subtotal + baseShipping + codFee - discountAmount) * 100) / 100;

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      userId: user.id,
      addressId: shippingAddressId,
      billingAddressId: billingAddressId ?? shippingAddressId,
      paymentMethod,
      subtotal,
      shippingFee: baseShipping,
      codFee,
      discount_code: validatedCouponCode,
      discount_amount: discountAmount > 0 ? discountAmount : null,
      total,
      credits_used: creditsUsed,
      status: "PENDING",
      source: source === "guided" ? "guided" : "direct",
    })
    .select("id")
    .single();

  if (orderError || !order) {
    return NextResponse.json({ error: "Order save failed" }, { status: 500 });
  }

  await supabase.from("order_items").insert(
    computedItems.map((item) => ({
      orderId: order.id,
      productId: item.productId,
      variantSelections: item.variantSelections,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      uploadedImages: item.uploadedImages,
    }))
  );

  if (creditsUsed > 0 && paymentMethod === "cod") {
    await spendCredits(user.id, creditsUsed);
  }

  // Kapıda ödemede bildirim hemen gönderilir (ödeme zaten kapıda)
  // Kredi kartında bildirimler PayTR callback'te gönderilir (ödeme onayı sonrası)
  if (paymentMethod === "cod") {
    const [{ data: address }, { data: profile }] = await Promise.all([
      supabase.from("addresses").select("fullName, phone, address, district, city").eq("id", shippingAddressId).single(),
      supabase.from("profiles").select("phone, phone_verified, notify_delivery_contact").eq("id", user.id).single(),
    ]);

    const itemsText = computedItems.map((item) => {
      const name = item.productName ?? item.productId;
      const vs = item.variantSelections as Record<string, { label?: string }> | null;
      const variants = vs && Object.keys(vs).length > 0
        ? " (" + Object.values(vs).map((v) => v?.label).filter(Boolean).join(", ") + ")"
        : "";
      const unitPrice = item.unitPrice.toLocaleString("tr-TR");
      const lineTotal = (item.unitPrice * item.quantity).toLocaleString("tr-TR");
      const priceStr = item.quantity > 1 ? `${unitPrice} ₺ × ${item.quantity} = ${lineTotal} ₺` : `${lineTotal} ₺`;
      return `• ${name}${variants}: ${priceStr}`;
    }).join("\n");

    const orderNote = collectOrderNotes(computedItems.map((item) =>
      (productMap.get(item.productId) as { order_note?: string | null } | undefined)?.order_note));

    const notifyPayload = {
      orderNo: order.id.slice(0, 8).toUpperCase(),
      subtotal,
      shippingFee: baseShipping,
      codFee,
      total,
      items: itemsText,
      discountCode: validatedCouponCode,
      discountAmount: discountAmount > 0 ? discountAmount : null,
      orderNote,
    };

    const recipients = new Set<string>();
    // Yalnız DOĞRULANMIŞ kendi telefonuna bildirim (yanlış/typo numaraya spam gitmesin)
    if (profile?.phone && profile.phone_verified) recipients.add(profile.phone);
    if (profile?.notify_delivery_contact && address?.phone) recipients.add(address.phone);

    recipients.forEach((phone) => notifyOrderCreated({ phone, ...notifyPayload }));

    sendOrderNotification({
      orderId: order.id,
      customerEmail: user.email!,
      customerName: user.user_metadata?.full_name ?? null,
      items: computedItems.map((item) => ({
        productName: item.productName ?? item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        uploadedImages: item.uploadedImages,
      })),
      subtotal,
      shippingFee: baseShipping,
      codFee,
      total,
      shippingAddress: address ?? { fullName: "", phone: "", address: "", district: "", city: "" },
      discountCode: validatedCouponCode,
      discountAmount: discountAmount > 0 ? discountAmount : null,
      orderNote,
    }).catch((err) => console.error("[orderNotification]", err));
  }

  return NextResponse.json({ orderId: order.id });
}
