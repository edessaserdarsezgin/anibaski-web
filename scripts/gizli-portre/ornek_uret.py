"""Gizli Portre tanıtım sayfası için örnek görsel üretici.

Her illusion tasarımı için iki dosya yazar (sayfa `public/gizli-portre/` altında bunları bekler):
  <is>__<stil>__normal.jpg  çiçek tablosu (1000 px kare)
  <is>__<stil>__foto.jpg    RENKLİ orijinal fotoğraf, tablonun kadrajına hizalı (yüzler tablodaki yüzlerin üstüne düşer)
  _kontrol_<ad>.jpg         elle bakmak için: [tablo | tablo kısık göz | foto kısık göz | foto]

Kullanım (illusion'un sanal ortamıyla çalıştır; illusion'un dosyalarına YAZMAZ):
  ~/projects/python/illusion/.venv/bin/python scripts/gizli-portre/ornek_uret.py \\
      CIKTI_KLASORU  ADAY_KLASOR_YA_DA_DOSYA [...]  --  ~/Tablolar/<is>/tasarimlar/<tasarim>.png [...]

  Adaylar: renkli orijinal olabilecek fotoğraflar (ör. /run/media/serdar/SERDAR_HDD/Cicek ve alt klasörleri).
  İşin kendi kaynak.* dosyası renkliyse otomatik aday olur.

Nasıl karar verir (illusion'un kendi parçaları):
  1. Renkli asıl: tablo/renk.py `eslestir` — işin kesimi (seffaf.png) adayların içinde aranır; skor ≥ 0.75 olmalı.
     Pratikte doğru eşleşme 0.98–1.00; 0.6–0.8 arası çıkanlar görsel kontrolde hep YANLIŞ çıktı (2 Ara 2026).
  2. Kadraj: tablo/reels.py `hizali_kisi` kuralı — tasarımın kontrol_izi'si güncel kontrol görüntüsüyle ≥ 0.9.
     İzi olmayan eski tasarımlarda bu denetlenemez → raporda "iz": null; _kontrol_ görseline elle bak
     (2 Ara: mavi-bordo-kobalt izsizdi ve eski kadrajla üretilmişti, yüzler kaymıştı).
  3. Yerleşim: tablo/hazirlik.py `_yerlesim` hesabının aynısı; renkli fotoğrafın tamamı tuvale taşınır.

Bilinen illusion hatası (burada yamalı): renk._ncc düz bölgede (patlamış gök, beyaz duvar) varyans ~0 olunca
skoru 1'in üstüne çıkarıyor (3–10 ölçüldü) ve yanlış fotoğraf "eşleşiyor". Aşağıda varyans tabanıyla düzeltildi.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

sys.path.insert(0, str(Path.home() / "projects/python/illusion"))
import tablo.renk as renk  # noqa: E402
from tablo.hazirlik import N, kontrol_hazirla, seffaf_yap  # noqa: E402
from tablo.isler import Is  # noqa: E402
from tablo.reels import HIZA_ESIK  # noqa: E402

PX = 1000


def _ncc_saglam(R, T, M):
    """renk._ncc ile aynı; tek fark varyans tabanı (bkz. modül notu)."""
    h, w = T.shape
    H, W = R.shape
    n = M.sum()
    if n < 20:
        return -1.0, 0, 0
    Tm = (T - (T * M).sum() / n) * M
    tn = np.sqrt((Tm ** 2).sum()) + 1e-6
    sekil = (H + h, W + w)
    fR, fR2 = np.fft.rfft2(R, sekil), np.fft.rfft2(R * R, sekil)

    def ilinti(F, K):
        return np.fft.irfft2(F * np.conj(np.fft.rfft2(K, sekil)), sekil)[: H - h + 1, : W - w + 1]

    pay = ilinti(fR, Tm)
    sR, sR2 = ilinti(fR, M), ilinti(fR2, M)
    var = np.maximum(sR2 - sR ** 2 / n, (tn ** 2) * 0.25)  # aday bölge en az şablonun dörtte biri kadar değişken
    skor = np.clip(pay / (np.sqrt(var) * tn), -1, 1)
    y, x = np.unravel_index(int(np.argmax(skor)), skor.shape)
    return float(skor[y, x]), int(x), int(y)


renk._ncc = _ncc_saglam


def yerlesim(seffaf, a):
    """illusion tablo/hazirlik.py::_yerlesim ile aynı hesap; kesimin bb'si + ölçek + tuvaldeki ofseti döner."""
    t = seffaf_yap(seffaf, a.esik)
    alfa = t.getchannel("A")
    if a.kenar > 0:
        alfa = alfa.filter(ImageFilter.MinFilter(a.kenar * 2 + 1)).filter(ImageFilter.GaussianBlur(a.kenar / 2))
    A = np.asarray(alfa, np.float32).copy()
    bant = int(A.shape[1] * a.erit)
    if bant > 0:
        rampa = np.linspace(0, 1, bant, dtype=np.float32)
        if A[:, :3].max() > 128:
            A[:, :bant] *= rampa[None, :]
        if A[:, -3:].max() > 128:
            A[:, -bant:] *= rampa[::-1][None, :]
        alfa = Image.fromarray(A.astype(np.uint8))
    bb = alfa.point(lambda v: 255 if v > 8 else 0).getbbox()
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    s = N * a.genislik / w
    if a.yan_eri == 0 and h * s < N * (1 - a.ust):
        s = N * (1 - a.ust) / h
    return bb, s, (N - round(w * s)) // 2, int(N * a.ust)


def kucuk(im):
    return np.asarray(im.convert("L").resize((128, 128), Image.LANCZOS), np.float32).ravel()


def kisik(im, px=240):
    """'Gözlerini kıs' görünümü: gri, 44 px'e küçültülüp büyütülmüş (illusion galeri.py ile aynı fikir)."""
    return im.convert("L").resize((44, 44), Image.BILINEAR).resize((px, px), Image.BICUBIC).convert("RGB")


def main():
    ayrac = sys.argv.index("--")
    cikti = Path(sys.argv[1])
    cikti.mkdir(parents=True, exist_ok=True)
    adaylar = []
    for a in sys.argv[2:ayrac]:
        p = Path(a)
        if p.is_dir():
            adaylar += sorted(x for x in p.rglob("*") if x.suffix.lower() in (".jpg", ".jpeg", ".png"))
        else:
            adaylar.append(p)
    tasarimlar = [Path(t) for t in sys.argv[ayrac + 1:]]

    renkliler = {}
    for p in adaylar:
        try:
            im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        except OSError:
            continue
        if not renk.renksiz_mi(im):
            renkliler[p] = im
    print(f"{len(renkliler)} renkli aday", file=sys.stderr)

    onbellek, rapor = {}, []
    for t in tasarimlar:
        is_ = t.parent.parent
        i = Is.ac(is_)
        ayar, seffaf = i.ayar_yukle(), Image.open(i.seffaf)
        kontrol = kontrol_hazirla(seffaf, ayar)
        kontrol = kontrol[0] if isinstance(kontrol, tuple) else kontrol
        iz = is_ / "kontrol_izi" / f"{t.stem}.png"
        iz_skor = float(np.corrcoef(kucuk(kontrol), kucuk(Image.open(iz)))[0, 1]) if iz.exists() else None

        if is_ not in onbellek:
            en_iyi = (-1.0, None, (1.0, 0.0, 0.0))
            kaynak = next(is_.glob("kaynak.*"))
            yerel = {} if renk.renksiz_mi(Image.open(kaynak)) else \
                {kaynak: ImageOps.exif_transpose(Image.open(kaynak)).convert("RGB")}
            for p, im in {**yerel, **renkliler}.items():
                k, dx, dy, s = renk.eslestir(seffaf, im)
                if s > en_iyi[0]:
                    en_iyi = (s, p, (k, dx, dy))
            onbellek[is_] = en_iyi
            print(f"{is_.name}: {en_iyi[1].name if en_iyi[1] else '-'} skor {en_iyi[0]:.3f}", file=sys.stderr)
        skor, foto, (k, dx, dy) = onbellek[is_]

        satir = {"is": is_.name, "tasarim": t.name, "iz": None if iz_skor is None else round(iz_skor, 3),
                 "foto": str(foto) if foto else None, "eslesme": round(skor, 3)}
        rapor.append(satir)
        if skor < renk.ESLESME_ESIK or (iz_skor is not None and iz_skor < HIZA_ESIK):
            satir["durum"] = "ATLANDI"
            continue

        # renkli = seffaf·k + d ; tuval = (seffaf − bb)·s + (x0, y0)  →  tuval = renkli·(s/k) + o
        bb, s, x0, y0 = yerlesim(seffaf, ayar)
        S = s / k
        ox, oy = x0 - (dx / k + bb[0]) * s, y0 - (dy / k + bb[1]) * s
        renkli = renkliler.get(foto) or ImageOps.exif_transpose(Image.open(foto)).convert("RGB")
        tuval = renkli.transform((N, N), Image.AFFINE, (1 / S, 0, -ox / S, 0, 1 / S, -oy / S),
                                 Image.BICUBIC, fillcolor=(20, 20, 20))
        tablo = Image.open(t).convert("RGB")
        ad = f"{is_.name[11:]}__{t.stem.split('_seed')[0]}"
        tablo.resize((PX, PX), Image.LANCZOS).save(cikti / f"{ad}__normal.jpg", quality=84)
        tuval.resize((PX, PX), Image.LANCZOS).save(cikti / f"{ad}__foto.jpg", quality=84)

        sayfa = Image.new("RGB", (4 * 246, 240), "white")
        for c, im in enumerate([tablo.resize((240, 240)), kisik(tablo), kisik(tuval), tuval.resize((240, 240))]):
            sayfa.paste(im, (c * 246, 0))
        sayfa.save(cikti / f"_kontrol_{ad}.jpg", quality=80)
        satir["durum"] = "TAMAM" if iz_skor is not None else "TAMAM (iz yok: _kontrol_ görseline elle bak)"
        satir["ad"] = ad
    print(json.dumps(rapor, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
