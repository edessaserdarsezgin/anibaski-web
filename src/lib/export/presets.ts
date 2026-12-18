// Hazır şablonlar: "Yeni şablon"da başlangıç noktası (kullanıcı kopyasını düzenler).
import type { ExportTemplate } from "./template";

/** Navlungo "Domestic Excel Taslak" toplu gönderi şablonu — başlık ve açıklama satırı birebir. */
export const NAVLUNGO_POSTS: ExportTemplate = {
  name: "Navlungo toplu gönderi", kind: "shipping", sheetName: "Posts", rowMode: "order", extraRows: 1, isActive: true,
  columns: [
    { header: "Referans ID", extra: ["Bu satırı silmeyiniz"], source: "ref" },
    { header: "Müşteri Adı", extra: [""], source: "ship.name" },
    { header: "Müşteri Email Adresi", extra: [""], source: "email" },
    { header: "Müşteri Telefonu", extra: ["Telefon formatı 5XXXXXXXXX"], source: "phone10" },
    { header: "Müşteri Adresi", extra: [""], source: "ship.address" },
    { header: "Müşteri İli", extra: [""], source: "ship.city" },
    { header: "Müşteri İlçesi", extra: [""], source: "ship.district" },
    { header: "Desi", extra: [""], source: "desi" },
    { header: "Paket Sayısı", extra: [""], source: "parcels" },
    { header: "Hizmet Türü", extra: ["Hizmet türü: aynı gün için 1, standart teslimat 2, iade için 3 giriniz"], source: "text", text: "2" },
    { header: "Taşıyıcı", extra: ["Otomatik veya Kapsam Alanına Göre göre için 1, Sürat Kargo için 9, Hepsijet için 10, Kolay Gelsin için 11, Scotty için 12, Aras Kargo için 13, PTT Kargo için 14,HepsijetXl için 16, Yurtiçi Kargo için 18 , İstanbul Route34 için 19 , Turkish Cargo için 20 giriniz"], source: "text", text: "10" },
    { header: "Ödeme Türü", extra: ["Ödeme türü: peşin ise 0, kapıda nakit ise 1, kapıda kredi kartı ise 2 giriniz."], source: "payment", map: [{ from: "kart", to: "0" }, { from: "kapida", to: "1" }] },
    { header: "Kapıda Ödeme Bedeli", extra: [""], source: "codAmount" },
    { header: "Not", extra: [""], source: "text", text: "AnıBaskı sipariş #{ref}" },
  ],
};

/** Örnek e-Arşiv fatura satırları: entegratörün şablonuna göre sütunlar değiştirilir. */
export const SAMPLE_INVOICE: ExportTemplate = {
  name: "e-Arşiv fatura (örnek)", kind: "invoice", sheetName: "Faturalar", rowMode: "line", extraRows: 0, isActive: true,
  columns: [
    { header: "Sipariş No", extra: [], source: "ref" },
    { header: "Fatura Tarihi", extra: [], source: "date" },
    { header: "Alıcı Adı Soyadı", extra: [], source: "bill.name" },
    { header: "TCKN/VKN", extra: [], source: "tckn" },
    { header: "Adres", extra: [], source: "bill.address" },
    { header: "İlçe", extra: [], source: "bill.district" },
    { header: "İl", extra: [], source: "bill.city" },
    { header: "Ülke", extra: [], source: "country" },
    { header: "E-posta", extra: [], source: "email" },
    { header: "Telefon", extra: [], source: "phone10" },
    { header: "Mal/Hizmet", extra: [], source: "line.name" },
    { header: "Miktar", extra: [], source: "line.quantity" },
    { header: "Birim", extra: [], source: "text", text: "Adet" },
    { header: "Birim Fiyat (KDV Hariç)", extra: [], source: "line.unitNet" },
    { header: "KDV Oranı", extra: [], source: "line.rate" },
    { header: "KDV Tutarı", extra: [], source: "line.vat" },
    { header: "Tutar (KDV Hariç)", extra: [], source: "line.net" },
    { header: "Tutar (KDV Dahil)", extra: [], source: "line.gross" },
  ],
};

export const PRESETS = { navlungo: NAVLUNGO_POSTS, invoice: SAMPLE_INVOICE } as const;
