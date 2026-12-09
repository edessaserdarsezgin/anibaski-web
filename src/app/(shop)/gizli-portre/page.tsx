import Link from "next/link";
import { getCompanyInfo } from "@/lib/company";
import { pageMetadata } from "@/lib/seo";
import { waLink } from "@/lib/phone";
import PortraitCard from "./PortraitCard";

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

// Stil kataloğu: 18 stil, hepsi aynı fotoğraftan (illusion 2026-12-01_<stil> işleri; her stilde yüzü en iyi okunan tasarım)
const CATALOG: [string, string][] = [
  ["hollanda-buketi", "Hollanda Buketi"],
  ["kizil-sakayik", "Kızıl Şakayık"],
  ["koyu-sakayik", "Koyu Şakayık"],
  ["gul-buketi", "Gül Buketi"],
  ["beyaz-zarafet", "Beyaz Zarafet"],
  ["krem-seftali-mavi", "Krem Şeftali Mavi"],
  ["lacivert-buket", "Lacivert Buket"],
  ["ortanca", "Ortanca"],
  ["orkide", "Orkide"],
  ["leylak", "Leylak"],
  ["sumbul", "Sümbül"],
  ["menekse-bahcesi", "Menekşe Bahçesi"],
  ["lale-buketi", "Lale Buketi"],
  ["kir-cicekleri", "Kır Çiçekleri"],
  ["aycicegi", "Ayçiçeği"],
  ["amber-isigi", "Amber Işığı"],
  ["sonbahar", "Sonbahar"],
  ["soft-barok-karisik", "Soft Barok"],
];


const STEPS = [
  { t: "Fotoğrafını gönder", d: "WhatsApp'tan yaz ya da fotoğrafını dükkâna getir." },
  { t: "Stilini seç", d: "Çiçek ve renk stillerimizden sana en yakın olanı birlikte seçelim." },
  { t: "Tasarımını seç", d: "Sana 4–6 tasarım hazırlıyoruz. Beğenmezsen 1 kez ücretsiz yeniden yaparız." },
  { t: "Teslim al", d: "Dijital dosya ya da kanvas tablo olarak dükkândan teslim." },
];

// Kanvas fiyatları (Serdar, 9 Ara 2026)
const PRICES: [string, string][] = [
  ["40 × 40 cm", "1.900 TL"],
  ["50 × 50 cm", "2.400 TL"],
  ["60 × 60 cm", "2.900 TL"],
];

const PHOTO_TIPS = [
  "Yüz net ve önden çekilmiş olsun",
  "Işık iyi olsun, yüzde sert gölge olmasın",
  "Kafa ve saç kadrajdan kesilmemiş olsun",
  "Güneş gözlüğü olmasın",
  "Telefonun orijinal fotoğrafını gönder; WhatsApp'ta “belge olarak” gönderirsen sıkıştırılmaz",
];

function WaButton({ href, className = "" }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-full transition-colors ${className}`}
    >
      WhatsApp&apos;tan Yaz
    </a>
  );
}

export default async function GizliPortrePage() {
  const c = await getCompanyInfo();
  const wa = c.supportPhone || c.phone;
  const waHref = wa ? waLink(wa, WA_TEXT) : "/iletisim";

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-8 py-12">
      {/* Hero */}
      <section className="grid md:grid-cols-2 gap-10 items-center mb-20">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.25em] uppercase mb-3">Kişiye Özel Tablo</p>
          <h1 className="font-serif text-4xl md:text-5xl text-text mb-5 leading-tight">Gizli Portre Tablo</h1>
          <p className="text-text-light text-lg mb-4">
            İlk bakışta klasik bir çiçek natürmortu: vazoda zengin bir buket, yağlı boya havası.
          </p>
          <p className="text-text-light text-lg mb-8">
            <strong className="text-text">Gözlerini kısınca ya da biraz uzaklaşınca</strong> çiçeklerin arasında
            sevdiğin kişinin portresi beliriyor. Senin fotoğrafından, sana özel üretilir. Tek kişi, çift ya da 3 kişilik aile olabilir.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <WaButton href={waHref} />
            <span className="text-sm text-text-light">Kanvas tablo {PRICES[0][1]}&apos;den · 2–3 günde teslim</span>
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

      {/* Ölçü ve fiyat */}
      <section className="mb-20">
        <h2 className="font-serif text-3xl text-text mb-2">Ölçü ve Fiyat</h2>
        <p className="text-text-light mb-8">Kanvas tablo, germe kasnak üzerinde. Fotoğraftan teslime 2–3 gün.</p>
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
            <strong className="text-text">Dijital dosya</strong> ya da <strong className="text-text">kanvas tablo</strong>{" "}
            olarak teslim ediyoruz. Hazırlık süresi 2–3 gün. Kanvas tablolar şimdilik yalnızca dükkândan teslim alınabilir.
          </p>
          {c.address && (
            <p className="text-sm text-text-light mb-1">
              <span className="font-semibold text-text">Adres:</span> {c.address}
            </p>
          )}
          {c.workingHours && (
            <p className="text-sm text-text-light">
              <span className="font-semibold text-text">Çalışma saatleri:</span> {c.workingHours}
            </p>
          )}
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
          <strong className="text-text">Kişiye özel üretim:</strong> Her tablo senin fotoğrafından özel olarak üretilir.
        </p>
      </section>

      {/* Kapanış CTA */}
      <section className="text-center">
        <h2 className="font-serif text-3xl text-text mb-3">Kendi gizli portreni yaptıralım</h2>
        <p className="text-text-light mb-6">Fotoğrafını WhatsApp&apos;tan gönder ya da dükkâna uğra.</p>
        <WaButton href={waHref} />
      </section>
    </div>
  );
}
