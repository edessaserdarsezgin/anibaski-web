import Link from "next/link";
import { getCompanyInfo } from "@/lib/company";
import { pageMetadata } from "@/lib/seo";
import { waLink } from "@/lib/phone";
import { GIZLI_PORTRE_STYLES, GIZLI_PORTRE_COLLECTION_SLUG } from "@/lib/gizliPortre";
import { getCollectionBySlug, getCollectionProducts } from "@/lib/collections";
import ProductCard from "@/components/product/ProductCard";
import PortraitCard from "./PortraitCard";
import { STEPS, PRICES, vitrinMode } from "./content";

export function generateMetadata() {
  return pageMetadata("/gizli-portre");
}

const WA_TEXT = "Gizli portre tablo hakkında bilgi almak istiyorum";

// Görseller: <slug>__normal.jpg (tablo) + <slug>__foto.jpg (orijinal fotoğraf, illusion kadrajına hizalı).
// Stil adları illusion `tablo/stiller.py` STILLER sözlüğünden (dosya adı: <stil>-<fon>[-<vazo>])
const HERO = { slug: "serdar3__hollanda-lacivert", caption: "Hollanda Buketi · lacivert fon · tek kişi" };

// Örnekler: renkli orijinali bulunan ve kadrajı doğrulanan işler (illusion renk.eslestir ≥ 0.98, kontrol izi tutuyor)
const EXAMPLES = [
  { slug: "serdar2__hollanda-zeytin", caption: "Hollanda Buketi · tek kişi" },
  { slug: "rahsan-cemal__beyaz-kahve", caption: "Beyaz Zarafet · anne ve çocuk" },
  { slug: "serdar7__menekse-bordo-lapis", caption: "Menekşe Bahçesi · aile" },
  { slug: "serdar8__mavi-gri-lapis", caption: "Lacivert Buket · aile" },
  { slug: "serdar8__orkide-gri-lapis", caption: "Orkide · aile" },
];

// Stil kataloğu: stil listesi lib/gizliPortre.ts'te (ürünlerle ortak tek kaynak)
const CATALOG: [string, string][] = GIZLI_PORTRE_STYLES.map((s) => [s.slug, s.name]);


const PHOTO_TIPS = [
  "Yüz net ve önden çekilmiş olsun",
  "Işık iyi olsun, yüzde sert gölge olmasın",
  "Kafa ve saç kadrajdan kesilmemiş olsun",
  "Güneş gözlüğü olmasın",
  "Telefonun orijinal fotoğrafını gönder; WhatsApp'ta “belge olarak” gönderirsen sıkıştırılmaz",
];

const BTN_PRIMARY = "inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-full transition-colors";
const BTN_SECONDARY = "inline-flex items-center justify-center gap-2 px-6 py-3 border border-border hover:border-primary text-text text-sm font-semibold rounded-full transition-colors";

/** Ürünler satıştayken ikincil "Soru sor", değilken birincil "WhatsApp'tan Yaz". */
function WaButton({ href, secondary = false }: { href: string; secondary?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-umami-event="gizli-portre-whatsapp"
      className={secondary ? BTN_SECONDARY : BTN_PRIMARY}
    >
      {secondary ? "WhatsApp'tan Soru Sor" : "WhatsApp'tan Yaz"}
    </a>
  );
}

function OrderButton() {
  return (
    <a href="#siparis" data-umami-event="gizli-portre-stil-sec" className={BTN_PRIMARY}>
      Stilini Seç, Sipariş Ver
    </a>
  );
}

export default async function GizliPortrePage() {
  const c = await getCompanyInfo();
  const wa = c.supportPhone || c.phone;
  const waHref = wa ? waLink(wa, WA_TEXT) : "/iletisim";

  const collection = await getCollectionBySlug(GIZLI_PORTRE_COLLECTION_SLUG);
  const products = collection ? await getCollectionProducts(collection.id) : [];
  const mode = vitrinMode(products.length);

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-8 py-12">
      {/* Hero */}
      <section className="grid md:grid-cols-2 gap-10 items-center mb-20">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.25em] uppercase mb-3">Kişiye Özel Tablo</p>
          <h1 className="font-serif text-4xl md:text-5xl text-text mb-5 leading-tight">Gizli Portre Tablo</h1>
          <p className="text-text-light text-lg mb-4">
            İlk bakışta klasik bir çiçek natürmortu: vazoda zengin bir buket, klasik tablo havası.
          </p>
          <p className="text-text-light text-lg mb-8">
            <strong className="text-text">Gözlerini kısınca ya da biraz uzaklaşınca</strong> çiçeklerin arasında
            sevdiğin kişinin portresi beliriyor. Senin fotoğrafından, sana özel üretilir. Tek kişi, çift ya da 3 kişilik aile olabilir.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {mode === "products" ? <><OrderButton /><WaButton href={waHref} secondary /></> : <WaButton href={waHref} />}
            <span className="text-sm text-text-light">Kanvas tablo {PRICES[0][1]}&apos;den · kargoyla kapına</span>
          </div>
        </div>
        <PortraitCard slug={HERO.slug} caption={HERO.caption} priority />
      </section>

      {/* Stil kataloğu */}
      <section className="mb-20">
        <h2 className="font-serif text-3xl text-text mb-2">Stilini Seç</h2>
        <p className="text-text-light mb-8">
          Aşağıdaki {CATALOG.length} tablonun hepsi aynı fotoğraftan yapıldı; yalnızca çiçek stili değişiyor. Bir tabloya dokun ya
          da üzerine gel, fotoğrafı gör. Sonra ekrandan uzaklaşıp ya da gözlerini kısıp tekrar bak.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {CATALOG.map(([slug, name]) => (
            <PortraitCard key={slug} slug={`katalog/${slug}`} caption={name} compact />
          ))}
        </div>
      </section>

      {/* Örnekler */}
      <section className="mb-20">
        <h2 className="font-serif text-3xl text-text mb-2">Örnek Tablolar</h2>
        <p className="text-text-light mb-8">
          Tek kişi, iki kişi ya da kalabalık bir aile; son üç tablo aynı aile fotoğrafından. Tabloya dokun ya da üzerine gel: orijinal fotoğrafı gör.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {EXAMPLES.map((e) => (
            <PortraitCard key={e.slug} slug={e.slug} caption={e.caption} />
          ))}
        </div>
      </section>

      {/* Süreç */}
      <section className="mb-20">
        <h2 className="font-serif text-3xl text-text mb-8">Nasıl Çalışır?</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="bg-white rounded-2xl border border-border p-5">
              <span className="w-9 h-9 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center mb-3">
                {i + 1}
              </span>
              <h3 className="font-semibold text-text mb-1">{s.t}</h3>
              <p className="text-sm text-text-light">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Sipariş: ürün vitrini (satıştayken) */}
      {mode === "products" && (
        <section id="siparis" className="mb-20 scroll-mt-28">
          <h2 className="font-serif text-3xl text-text mb-2">Stilini Seç ve Sipariş Ver</h2>
          <p className="text-text-light mb-8">
            Stili seç, ürün sayfasında ölçünü belirle ve fotoğrafını yükle. Ödemeden sonra tasarımların WhatsApp&apos;tan gelir.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {products.map((product) => {
              const productTags = product.productTags as unknown as { tagId: string; position: string; tag: { name: string; color: string } }[] | null;
              return <ProductCard key={product.id} product={{ ...product, basePrice: Number(product.basePrice), productTags }} />;
            })}
          </div>
        </section>
      )}

      {/* Ölçü ve fiyat */}
      <section className="mb-20">
        <h2 className="font-serif text-3xl text-text mb-2">Ölçü ve Fiyat</h2>
        <p className="text-text-light mb-8">Kanvas tablo, germe kasnak üzerinde. Tasarımını seçtikten sonra 2–3 iş gününde kargoya verilir.</p>
        <div className="grid sm:grid-cols-3 gap-4">
          {PRICES.map(([size, price]) => (
            <div key={size} className="bg-white rounded-2xl border border-border p-6 text-center">
              <p className="text-text-light text-sm mb-1">{size}</p>
              <p className="font-serif text-3xl text-text">{price}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Fotoğraf rehberi + teslim */}
      <section className="grid md:grid-cols-2 gap-6 mb-20">
        <div className="bg-white rounded-2xl border border-border p-6">
          <h2 className="font-serif text-2xl text-text mb-4">İyi Sonuç İçin Fotoğraf</h2>
          <ul className="space-y-2">
            {PHOTO_TIPS.map((t) => (
              <li key={t} className="flex gap-2 text-sm text-text-light">
                <span className="text-primary" aria-hidden>✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white rounded-2xl border border-border p-6">
          <h2 className="font-serif text-2xl text-text mb-4">Teslimat</h2>
          <p className="text-sm text-text-light mb-3">
            <strong className="text-text">Kanvas tablo</strong> olarak, özenle paketlenip kargoyla gönderiyoruz.
            Tasarımını seçtikten sonra 2–3 iş gününde kargoya verilir.
          </p>
          <p className="text-sm text-text-light">
            Ödeme kartla, sipariş sırasında alınır. Kişiye özel üretildiği için kapıda ödeme yoktur.
          </p>
        </div>
      </section>

      {/* KVKK + kişiye özel */}
      <section className="bg-bg border border-border rounded-2xl p-6 mb-16 text-sm text-text-light space-y-2">
        <p>
          <strong className="text-text">Fotoğrafların güvende:</strong> Gönderdiğin fotoğraflar yalnızca senin siparişin
          için kullanılır. Tasarımının örnek galeride yer alması ancak ayrıca yazılı iznin olursa mümkündür. Ayrıntılar için{" "}
          <Link href="/kvkk" className="text-primary font-semibold hover:underline">
            KVKK Aydınlatma Metni
          </Link>
          .
        </p>
        <p>
          <strong className="text-text">Kişiye özel üretim:</strong> Her tablo senin fotoğrafından özel olarak üretilir;
          bu nedenle cayma hakkı kapsamı dışındadır. Tasarımların hiçbirini beğenmezsen 1 kez ücretsiz yeniden tasarlarız.
        </p>
      </section>

      {/* Kapanış CTA */}
      <section className="text-center">
        <h2 className="font-serif text-3xl text-text mb-3">Kendi gizli portreni yaptıralım</h2>
        {mode === "products" ? (
          <>
            <p className="text-text-light mb-6">Stilini seç, fotoğrafını yükle; tasarımların WhatsApp&apos;tan gelsin.</p>
            <div className="flex flex-wrap justify-center gap-4"><OrderButton /><WaButton href={waHref} secondary /></div>
          </>
        ) : (
          <>
            <p className="text-text-light mb-6">Fotoğrafını WhatsApp&apos;tan gönder, birlikte stilini seçelim.</p>
            <WaButton href={waHref} />
          </>
        )}
      </section>
    </div>
  );
}
