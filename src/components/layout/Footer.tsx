import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-bg pb-16 md:pb-0">
      <div className="max-w-7xl mx-auto px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <Link href="/" className="font-serif text-xl text-text">
              Anı<span className="text-primary">Baskı</span>
            </Link>
            <p className="mt-3 text-sm text-text-light">
              Hayatın en güzel anlarını dokunulur kılıyoruz. Türkiye&apos;nin her yerine sevgiyle teslimat.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-text mb-3">Kategoriler</h3>
            <ul className="space-y-2 text-sm text-text-light">
              <li><Link href="/kategoriler/albumler-ve-kitaplar" className="hover:text-primary transition-colors">Foto Kitap</Link></li>
              <li><Link href="/kategoriler/fotograf-baskilari" className="hover:text-primary transition-colors">Fotoğraf Baskı</Link></li>
              <li><Link href="/kategoriler/duvar-dekorasyonu" className="hover:text-primary transition-colors">Duvar Dekorasyonu</Link></li>
              <li><Link href="/kategoriler/kisiye-ozel-hediyeler" className="hover:text-primary transition-colors">Hediyelikler</Link></li>
              <li><Link href="/gizli-portre" className="hover:text-primary transition-colors">Gizli Portre Tablo</Link></li>
              <li><Link href="/koleksiyonlar" className="hover:text-primary transition-colors">Koleksiyonlar</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-text mb-3">Yardım</h3>
            <ul className="space-y-2 text-sm text-text-light">
              <li><Link href="/siparisler" className="hover:text-primary transition-colors">Sipariş Takibi</Link></li>
              <li><Link href="/teslimat" className="hover:text-primary transition-colors">Teslimat</Link></li>
              <li><Link href="/sss" className="hover:text-primary transition-colors">S.S.S</Link></li>
              <li><Link href="/iletisim" className="hover:text-primary transition-colors">İletişim</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-text mb-3">Yasal</h3>
            <ul className="space-y-2 text-sm text-text-light">
              <li><Link href="/politikalar/gizlilik" className="hover:text-primary transition-colors">Gizlilik & KVKK</Link></li>
              <li><Link href="/politikalar/mesafeli-satis-sozlesmesi" className="hover:text-primary transition-colors">Mesafeli Satış Sözleşmesi</Link></li>
              <li><Link href="/politikalar/iptal-iade" className="hover:text-primary transition-colors">İptal ve İade</Link></li>
              <li><Link href="/politikalar/kullanim-kosullari" className="hover:text-primary transition-colors">Kullanım Koşulları</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-border text-center text-xs text-text-light">
          &copy; 2026 AnıBaskı. Tüm hakları saklıdır.
        </div>
      </div>
    </footer>
  );
}
