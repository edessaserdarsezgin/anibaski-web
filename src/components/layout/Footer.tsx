import Link from "next/link";
import { getNavCategories } from "@/lib/catalog";
import { getCompanyInfo } from "@/lib/company";
import { brandOwnerLine } from "@/lib/brandOwner";
import { displayPhone } from "@/lib/phone";

// Footer'da elle seçilmiş kategori linkleri; kategori pasifse link gizlenir.
const FOOTER_CATEGORIES = [
  { slug: "albumler-ve-kitaplar", label: "Foto Kitap" },
  { slug: "fotograf-baskilari", label: "Fotoğraf Baskı" },
  { slug: "duvar-dekorasyonu", label: "Duvar Dekorasyonu" },
  { slug: "kisiye-ozel-hediyeler", label: "Hediyelikler" },
];

export default async function Footer() {
  const [navCats, company] = await Promise.all([getNavCategories(), getCompanyInfo()]);
  const activeSlugs = new Set(navCats.map((c) => c.slug));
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
              {FOOTER_CATEGORIES.filter((c) => activeSlugs.has(c.slug)).map((c) => (
                <li key={c.slug}><Link href={`/kategoriler/${c.slug}`} className="hover:text-primary transition-colors">{c.label}</Link></li>
              ))}
              <li><Link href="/gizli-portre" className="hover:text-primary transition-colors">Gizli Portre Tablo</Link></li>
              <li><Link href="/koleksiyonlar" className="hover:text-primary transition-colors">Koleksiyonlar</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-text mb-3">Yardım</h3>
            <ul className="space-y-2 text-sm text-text-light">
              <li><Link href="/hakkimizda" className="hover:text-primary transition-colors">Hakkımızda</Link></li>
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
        <div className="mt-8 pt-6 border-t border-border text-center text-xs text-text-light space-y-1.5">
          <p>{brandOwnerLine(company)}</p>
          <address className="not-italic">
            {[company.address, company.phone && displayPhone(company.phone), company.email].filter(Boolean).join(" · ")}
          </address>
          <p>
            {[
              company.taxNo && `Vergi No: ${company.taxNo}`,
              company.kepAddress && `KEP: ${company.kepAddress}`,
              company.etbisNo && `ETBİS Kayıt No: ${company.etbisNo}`,
            ].filter(Boolean).join(" · ")}
          </p>
          <p>&copy; 2026 AnıBaskı. Tüm hakları saklıdır.</p>
        </div>
      </div>
    </footer>
  );
}
