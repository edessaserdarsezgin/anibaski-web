// src/lib/gizliPortre.ts — Gizli Portre stilleri ve ürün verisi. TEK kaynak:
// /gizli-portre sayfası (katalog) ve scripts/gizli-portre/urunleri_olustur.ts buradan okur.
// Tasarım: docs/superpowers/specs/2026-12-11-gizli-portre-urunleri-design.md

/** Stil adları illusion `tablo/stiller.py`'den; sıra = katalog ve koleksiyon sırası.
 *  Görseller: public/gizli-portre/katalog/<slug>__normal.jpg (tablo) + <slug>__foto.jpg (orijinal). */
export const GIZLI_PORTRE_STYLES: { slug: string; name: string }[] = [
  { slug: "hollanda-buketi", name: "Hollanda Buketi" },
  { slug: "kizil-sakayik", name: "Kızıl Şakayık" },
  { slug: "koyu-sakayik", name: "Koyu Şakayık" },
  { slug: "gul-buketi", name: "Gül Buketi" },
  { slug: "beyaz-zarafet", name: "Beyaz Zarafet" },
  { slug: "krem-seftali-mavi", name: "Krem Şeftali Mavi" },
  { slug: "lacivert-buket", name: "Lacivert Buket" },
  { slug: "ortanca", name: "Ortanca" },
  { slug: "orkide", name: "Orkide" },
  { slug: "leylak", name: "Leylak" },
  { slug: "sumbul", name: "Sümbül" },
  { slug: "menekse-bahcesi", name: "Menekşe Bahçesi" },
  { slug: "lale-buketi", name: "Lale Buketi" },
  { slug: "kir-cicekleri", name: "Kır Çiçekleri" },
  { slug: "aycicegi", name: "Ayçiçeği" },
  { slug: "amber-isigi", name: "Amber Işığı" },
  { slug: "sonbahar", name: "Sonbahar" },
  { slug: "soft-barok-karisik", name: "Soft Barok" },
];

/** Her stilin görünümü (katalog görsellerinden) — ürün açıklamasının ilk cümlesi; açıklamalar birbirinin kopyası olmasın. */
export const GIZLI_PORTRE_LOOKS: Record<string, string> = {
  "hollanda-buketi": "Koyu fonda, mavi desenli porselen vazoda beyaz ve şeftali tonlu güller, ortancalar ve mor kır çiçekleri; Hollanda natürmort tablolarını anımsatan klasik bir buket.",
  "kizil-sakayik": "Koyu fonda, beyaz porselen vazoda kırmızı ve beyaz şakayıklar ile narin beyaz tomurcuklar; güçlü kontrastlı, canlı bir kompozisyon.",
  "koyu-sakayik": "Koyu fonda, altın süslemeli porselen vazoda pudra pembesi ve koyu bordo şakayıklar; yeşil yapraklarla dengelenmiş romantik bir buket.",
  "gul-buketi": "Koyu fonda kırmızı, somon ve pembe güllerden oluşan dolgun bir buket; yağlı boya tablo havasında sıcak ve romantik bir kompozisyon.",
  "beyaz-zarafet": "Koyu fonda, altın kenarlı porselen vazoda beyaz ve krem çiçekler; sade renkleriyle her odaya uyan zarif bir tablo.",
  "krem-seftali-mavi": "Koyu fonda krem ve pembe güller, turuncu şakayıklar ve küçük mavi çiçekler; şeftali tonlarında sıcak ve yumuşak bir buket.",
  "lacivert-buket": "Koyu fonda krem ortancalar ve lacivert, mavi çiçekler; soğuk tonlarda sakin ve ferah bir buket.",
  "ortanca": "Koyu fonda pembe, lila, mavi ve krem ortancalar; pastel tonlarda yumuşak ve dolgun bir buket.",
  "orkide": "Koyu fonda, beyaz porselen vazoda beyaz, lila ve fuşya orkideler; zarif ve modern bir kompozisyon.",
  "leylak": "Koyu fonda lila ve mor çiçekler, pudra pembesi güller ve beyaz tomurcuklar; pastel tonlarda romantik bir buket.",
  "sumbul": "Koyu fonda, beyaz porselen vazoda krem ve sarı çiçekler ile mavi çan çiçekleri; bahar havasında ferah bir buket.",
  "menekse-bahcesi": "Koyu fonda sarı, mor, beyaz ve kırmızı hercai menekşeler; neşeli ve renkli bir buket.",
  "lale-buketi": "Koyu fonda, sarı bir vazoda kırmızı, sarı, beyaz ve pembe laleler; canlı bir ilkbahar buketi.",
  "kir-cicekleri": "Koyu fonda beyaz papatyalar, kırmızı gelincikler, mavi peygamber çiçekleri ve turuncu çiçekler; doğal bir kır buketi.",
  "aycicegi": "Koyu fonda ayçiçekleri ve sarı güller; güneş sarısı tonlarda sıcak ve enerjik bir buket.",
  "amber-isigi": "Koyu fonda turuncu, sarı ve şeftali tonlu katmerli çiçekler; amber renklerinde sıcak, ışıltılı bir buket.",
  "sonbahar": "Koyu fonda kırmızı ve sarı kasımpatılar ile turuncu çiçekler; sonbahar tonlarında güçlü renkli bir buket.",
  "soft-barok-karisik": "Koyu fonda, beyaz porselen vazoda pembe ve kırmızı şakayıklar, sarı güller, laleler ve mavi kır çiçekleri; barok tablolar gibi bol çiçekli, renkli bir buket.",
};

export const GIZLI_PORTRE_COLLECTION_SLUG = "gizli-portre";

// Kanvas Tablolar › Gizli Portre Tablolar alt kategorisi (2026-12-13).
const GIZLI_PORTRE_CATEGORY_ID = "d90afb80-c40f-4592-9f3a-a5b3a9c68abe";
export const GIZLI_PORTRE_BASE_PRICE = 1900;

/** Yalnız kare ölçüler (dikdörtgen ertelendi). */
export const GIZLI_PORTRE_SIZES = [
  { label: "40 × 40 cm", value: "40x40", priceAddon: 0 },
  { label: "50 × 50 cm", value: "50x50", priceAddon: 500 },
  { label: "60 × 60 cm", value: "60x60", priceAddon: 1000 },
];

export type GizliPortreProductRow = {
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  categoryId: string;
  requiresPhotoUpload: boolean;
  photoCount: number;
  cod_allowed: boolean;
  isActive: boolean;
  // Desi ölçüsü ürün düzeyinde: 60×60 kanvasın paketli hali (küçük boylarda desi biraz fazla).
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_kg: number;
  metaTitle: string;
  metaDescription: string;
  order_note: string;
};

/** Sipariş sonrası WhatsApp mesajı + sipariş tamamlandı sayfasında gösterilen not (products.order_note). */
export const GIZLI_PORTRE_ORDER_NOTE =
  "Tasarımlarınız 2–3 saat içinde (mesai saatlerinde) hazırlanıp WhatsApp'tan gönderilecek. Beğendiğiniz tasarımı onayladığınızda baskıya başlıyoruz.";

function description(style: { slug: string; name: string }): string {
  const styleName = style.name;
  const look = GIZLI_PORTRE_LOOKS[style.slug];
  return `${look ? `${look}\n\n` : ""}Fotoğrafınızdaki yüz, uzaktan bakınca beliren gizli bir portre olarak ${styleName} çiçek tablosuna işlenir; yakından bakınca yalnızca çiçekleri görürsünüz.

Nasıl çalışır?
1. Ölçünüzü seçin ve fotoğrafınızı yükleyin (yüzün net ve aydınlık olduğu bir fotoğraf en iyi sonucu verir).
2. Ödemeniz onaylandıktan sonra 2–3 saat içinde (mesai saatlerinde) bu stilde 10–12 farklı tasarım hazırlayıp WhatsApp'tan gönderiyoruz.
3. Beğendiğinizi seçiyorsunuz; hiçbirini beğenmezseniz 1 kez ücretsiz yeniden tasarlıyoruz.
4. Tasarımı onayladığınızda baskıya başlıyoruz; kanvasınız kargoyla adresinize gönderilir.

Kişiye özel üretilen bir ürün olduğu için cayma hakkı kapsamı dışındadır.`;
}

export function buildGizliPortreProduct(style: { slug: string; name: string }): {
  product: GizliPortreProductRow;
  variants: { type: "Boyut"; label: string; value: string; priceAddon: number }[];
} {
  return {
    product: {
      name: `Gizli Portre — ${style.name}`,
      slug: `gizli-portre-${style.slug}`,
      description: description(style),
      basePrice: GIZLI_PORTRE_BASE_PRICE,
      categoryId: GIZLI_PORTRE_CATEGORY_ID,
      requiresPhotoUpload: true,
      photoCount: 1,
      cod_allowed: false,
      isActive: false,
      length_cm: 62,
      width_cm: 62,
      height_cm: 6,
      weight_kg: 1.5,
      metaTitle: `Gizli Portre Tablo — ${style.name} | Kişiye Özel Kanvas`,
      order_note: GIZLI_PORTRE_ORDER_NOTE,
      metaDescription: `Fotoğrafınızdan ${style.name} çiçek tablosuna gizlenmiş portre. 40, 50, 60 cm kanvas, 10–12 tasarım seçeneği.`,
    },
    variants: GIZLI_PORTRE_SIZES.map((s) => ({ type: "Boyut" as const, ...s })),
  };
}
