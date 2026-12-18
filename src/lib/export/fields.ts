// Excel şablonlarında kullanılabilen alanlar — tek kaynak (admin seçim listesi + motor).
// Her alan bir sipariş bağlamından (ExportOrder) değer üretir; kalem alanları satır modunda
// KDV dökümünün satırından (kargo ve kapıda ödeme bedeli dahil) okunur.
import type { OrderVat, VatLine } from "@/lib/vat";
import type { Cell } from "./xlsx";

export type ExportParty = { name: string; phone: string; address: string; city: string; district: string };

/** Sunucunun siparişten kurduğu, şablondan bağımsız bağlam. */
export type ExportOrder = {
  id: string; ref: string; createdAt: string;
  paymentMethod: string; total: number; shippingFee: number; codFee: number; discount: number;
  email: string;
  ship: ExportParty;
  bill: ExportParty;
  /** 10 haneli cep (5XXXXXXXXX) ya da cep değilse ham numara. */
  phone10: string; phoneIsMobile: boolean;
  /** Kargo: desi/koli; ürün ölçüsü eksik ve elle desi yoksa null. */
  shipment: { desi: number; parcels: number } | null;
  shipmentMissing: string[];
  vat: OrderVat;
  itemsSummary: string;
};

export type FieldGroup = "Sipariş" | "Alıcı (teslimat)" | "Fatura" | "Tutar" | "Kargo" | "Kalem (satır modunda)";
type Ctx = { o: ExportOrder; line: VatLine | null };
export type FieldDef = { key: string; label: string; group: FieldGroup; hint?: string; get: (c: Ctx) => Cell };

const day = (iso: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
const r2 = (n: number) => Math.round(n * 100) / 100;
const unit = (l: VatLine | null, k: "gross" | "net") => (l ? r2(l[k] / (l.quantity || 1)) : null);

/** Bireysel e-arşiv faturasında kimlik no bilinmiyorsa kullanılan GİB değeri. */
export const ANON_TCKN = "11111111111";

export const FIELDS: FieldDef[] = [
  { key: "ref", label: "Sipariş kodu", group: "Sipariş", hint: "8 karakter, ör. EBC6EA94", get: (c) => c.o.ref },
  { key: "orderId", label: "Sipariş numarası (tam)", group: "Sipariş", get: (c) => c.o.id },
  { key: "date", label: "Sipariş tarihi", group: "Sipariş", hint: "GG.AA.YYYY", get: (c) => day(c.o.createdAt) },
  { key: "payment", label: "Ödeme yöntemi (kod)", group: "Sipariş", hint: "kart / kapida — değer eşlemeyle sayıya çevrilebilir", get: (c) => (c.o.paymentMethod === "cod" ? "kapida" : "kart") },
  { key: "paymentLabel", label: "Ödeme yöntemi (yazı)", group: "Sipariş", get: (c) => (c.o.paymentMethod === "cod" ? "Kapıda ödeme" : "Kredi kartı") },
  { key: "items", label: "Ürünler (özet)", group: "Sipariş", hint: "2 × Ürün adı, …", get: (c) => c.o.itemsSummary },

  { key: "ship.name", label: "Alıcı adı", group: "Alıcı (teslimat)", get: (c) => c.o.ship.name },
  { key: "email", label: "E-posta", group: "Alıcı (teslimat)", get: (c) => c.o.email },
  { key: "phone10", label: "Telefon (5XXXXXXXXX)", group: "Alıcı (teslimat)", hint: "Adresteki numara cep değilse üyenin cep numarası", get: (c) => c.o.phone10 },
  { key: "phone", label: "Telefon (0 ile)", group: "Alıcı (teslimat)", get: (c) => (c.o.phoneIsMobile ? `0${c.o.phone10}` : c.o.phone10) },
  { key: "ship.address", label: "Adres", group: "Alıcı (teslimat)", get: (c) => c.o.ship.address },
  { key: "ship.district", label: "İlçe", group: "Alıcı (teslimat)", get: (c) => c.o.ship.district },
  { key: "ship.city", label: "İl", group: "Alıcı (teslimat)", get: (c) => c.o.ship.city },

  { key: "bill.name", label: "Fatura adı", group: "Fatura", hint: "Fatura adresi yoksa teslimat adresi", get: (c) => c.o.bill.name },
  { key: "tckn", label: "TCKN (bireysel)", group: "Fatura", hint: ANON_TCKN, get: () => ANON_TCKN },
  { key: "bill.address", label: "Fatura adresi", group: "Fatura", get: (c) => c.o.bill.address },
  { key: "bill.district", label: "Fatura ilçesi", group: "Fatura", get: (c) => c.o.bill.district },
  { key: "bill.city", label: "Fatura ili", group: "Fatura", get: (c) => c.o.bill.city },
  { key: "country", label: "Ülke", group: "Fatura", hint: "Türkiye", get: () => "Türkiye" },

  { key: "total", label: "Toplam (KDV dahil)", group: "Tutar", get: (c) => c.o.total },
  { key: "totalNet", label: "Toplam (KDV hariç)", group: "Tutar", get: (c) => c.o.vat.net },
  { key: "totalVat", label: "Toplam KDV", group: "Tutar", get: (c) => c.o.vat.vat },
  { key: "shippingFee", label: "Kargo ücreti (müşteriden)", group: "Tutar", get: (c) => c.o.shippingFee },
  { key: "codFee", label: "Kapıda ödeme bedeli (müşteriden)", group: "Tutar", get: (c) => c.o.codFee },
  { key: "discount", label: "İndirim", group: "Tutar", get: (c) => c.o.discount },
  { key: "codAmount", label: "Kapıda tahsil edilecek tutar", group: "Tutar", hint: "Kartla ödenmişse boş", get: (c) => (c.o.paymentMethod === "cod" ? c.o.total : null) },

  { key: "desi", label: "Desi", group: "Kargo", hint: "Elle girilen, yoksa ürün ölçülerinden; bilinmiyorsa boş", get: (c) => c.o.shipment?.desi ?? null },
  { key: "parcels", label: "Paket sayısı", group: "Kargo", get: (c) => c.o.shipment?.parcels ?? null },

  { key: "line.name", label: "Kalem adı", group: "Kalem (satır modunda)", hint: "Kargo ve kapıda ödeme bedeli de ayrı kalemdir", get: (c) => c.line?.label ?? null },
  { key: "line.quantity", label: "Miktar", group: "Kalem (satır modunda)", get: (c) => c.line?.quantity ?? null },
  { key: "line.unitNet", label: "Birim fiyat (KDV hariç)", group: "Kalem (satır modunda)", hint: "İndirim dağıtılmış", get: (c) => unit(c.line, "net") },
  { key: "line.unitGross", label: "Birim fiyat (KDV dahil)", group: "Kalem (satır modunda)", get: (c) => unit(c.line, "gross") },
  { key: "line.rate", label: "KDV oranı (%)", group: "Kalem (satır modunda)", get: (c) => c.line?.rate ?? null },
  { key: "line.vat", label: "KDV tutarı", group: "Kalem (satır modunda)", get: (c) => c.line?.vat ?? null },
  { key: "line.net", label: "Tutar (KDV hariç)", group: "Kalem (satır modunda)", get: (c) => c.line?.net ?? null },
  { key: "line.gross", label: "Tutar (KDV dahil)", group: "Kalem (satır modunda)", get: (c) => c.line?.gross ?? null },
];

export const FIELD_MAP = new Map(FIELDS.map((f) => [f.key, f]));
/** Bu alanlar kullanılıyorsa siparişin kargo eksikleri uyarı olarak döner. */
export const SHIPMENT_FIELDS = new Set(["desi", "parcels"]);
