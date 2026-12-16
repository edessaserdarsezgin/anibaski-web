// Siparişin kargo desisi — MÜŞTERİ FİYATI DEĞİL, iç maliyet sinyali.
//
// Taşıyıcı 1 desinin altını da 1 desi ücretlendiriyor ve ürünlerimizin çoğu 1 desiyi
// geçmiyor; yani kargo maliyetimiz pratikte SABİT. Bu rozetin cevapladığı tek soru:
// "bu sipariş o sabit bandın dışına çıktı mı?" — çıktıysa sabit kargo ücreti orada
// zayıflamaya başlar. Bkz. DECISIONS.md "Kargo Fiyatlandırması".

import type { OrderDesiResult } from "@/lib/shipping/desi";

export default function OrderDesiBadge({ desi, manualDesi = null }: { desi: OrderDesiResult; manualDesi?: number | null }) {
  // Elle girilen desi kargoda geçerli olandır; hesaplanan yalnız karşılaştırma için gösterilir
  if (manualDesi != null) {
    return (
      <p className="text-xs mt-1 text-text">
        <span className="font-semibold">Desi {manualDesi.toLocaleString("tr-TR")}</span> (elle girildi)
        {desi.tariffDesi > 0 && <span className="text-text-light"> · hesaplanan {desi.desi.toLocaleString("tr-TR")}</span>}
      </p>
    );
  }

  // Hiçbir kalemin ölçüsü yoksa sayı uydurmak yerine eksiği söyle
  if (desi.tariffDesi === 0) {
    return (
      <p className="text-xs text-amber-700 mt-1">
        ⚠ Desi yok — {desi.missingCount} üründe paket ölçüsü girilmemiş
      </p>
    );
  }

  const overBand = desi.tariffDesi > 1;
  return (
    <p className={`text-xs mt-1 ${overBand ? "text-amber-700 font-semibold" : "text-text-light"}`}>
      {desi.box} kutu · desi {desi.desi.toLocaleString("tr-TR")} → tarife {desi.tariffDesi}
      {desi.parcelCount > 1 && ` · ${desi.parcelCount} koli`}
      {overBand && " · sabit bandın üstünde"}
      {desi.missingCount > 0 && ` · ${desi.missingCount} üründe ölçü yok (eksik hesap)`}
    </p>
  );
}
