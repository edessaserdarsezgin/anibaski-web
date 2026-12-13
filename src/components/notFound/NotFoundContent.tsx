import Link from "next/link";
import SearchBar from "@/components/layout/SearchBar";
import { getNavCategories } from "@/lib/catalog";

// Site geneli 404 içeriği: (shop) not-found'u (header/footer layout'tan gelir) ve
// kök not-found (eşleşmeyen adresler; header/footer'ı kendisi çizer) kullanır.
export default async function NotFoundContent() {
  const categories = (await getNavCategories()).slice(0, 6);

  return (
    <section className="max-w-6xl mx-auto px-6 md:px-8 py-14 md:py-24 grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 md:gap-16 items-center">
      {/* Boş çıkmış baskı */}
      <figure className="print-drop mx-auto w-60 sm:w-72 bg-white p-3 pb-14 shadow-hover border border-border relative" aria-hidden="true">
        <div className="print-develop aspect-square bg-[radial-gradient(120%_90%_at_30%_20%,#fbe7d3_0%,#f2cc8f_45%,#e9a78f_100%)] flex items-center justify-center overflow-hidden">
          <span className="font-serif text-7xl sm:text-8xl text-white/85 tracking-tight select-none">404</span>
        </div>
        <figcaption className="absolute left-0 right-0 bottom-4 text-center font-serif italic text-text-light">
          kayıp kare
        </figcaption>
      </figure>

      <div className="max-w-xl">
        <h1 className="font-serif text-4xl md:text-5xl text-text leading-tight [text-wrap:balance]">
          Bu kare boş çıktı
        </h1>
        <p className="mt-4 text-lg text-text-light [text-wrap:pretty]">
          Aradığınız sayfa taşınmış ya da artık yayında değil. Ürünlerimiz ve siparişleriniz yerinde; aşağıdan devam edebilirsiniz.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex items-center px-6 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover transition-colors"
          >
            Ana sayfaya dön
          </Link>
          <Link
            href="/urunler"
            className="inline-flex items-center px-6 py-3 rounded-xl border border-border bg-white text-text font-semibold hover:border-primary hover:text-primary transition-colors"
          >
            Tüm ürünlere göz at
          </Link>
        </div>

        <div className="mt-10">
          <p className="text-sm font-semibold text-text mb-2">Aradığınızı yazın</p>
          <SearchBar />
        </div>

        {categories.length > 0 && (
          <nav aria-label="Kategoriler" className="mt-8">
            <p className="text-sm font-semibold text-text mb-3">Ya da bir kategoriden başlayın</p>
            <ul className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/kategoriler/${c.slug}`}
                    className="inline-block px-4 py-2 rounded-full bg-white border border-border text-sm text-text hover:border-primary hover:text-primary transition-colors"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </section>
  );
}
