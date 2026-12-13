import Link from "next/link";
import { getCompanyInfo } from "@/lib/company";
import { pageMetadata } from "@/lib/seo";

export function generateMetadata() {
  return pageMetadata("/hakkimizda");
}

// Baskı sürecinin üç güvencesi — ana sayfadaki "Laboratuvar" bölümüyle aynı iddialar (bkz. LabStory).
const PROCESS = [
  {
    title: "Fujifilm fotoğraf kağıdına banyolu baskı",
    text: "Klasik baskılarımız mürekkepli yazıcıda değil, Noritsu laboratuvarımızda ışığa duyarlı Fujifilm fotoğraf kağıdına basılır. Renkler kağıdın içinde oluşur, baskı uzun yıllar dayanır.",
  },
  {
    title: "30x90 cm'ye kadar",
    text: "Cüzdan boyundan panoramik büyük baskıya kadar aynı laboratuvar kalitesi.",
  },
  {
    title: "Bir fotoğrafçının gözünden geçer",
    text: "Baskıdan önce her fotoğrafı kontrol ederiz. Çözünürlüğü düşük ya da kadrajı riskli bir kare varsa basmadan önce size haber veririz.",
  },
];

export default async function HakkimizdaPage() {
  const c = await getCompanyInfo();
  const phone = c.supportPhone || c.phone;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://anibaski.com";

  // Google'a fiziksel dükkân bilgisi (yerel arama). Adres/telefon/saat admin "Firma Bilgileri"nden.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "PhotographyBusiness",
    name: "AnıBaskı",
    url: siteUrl,
    ...(c.address ? { address: { "@type": "PostalAddress", streetAddress: c.address, addressLocality: "Ankara", addressCountry: "TR" } } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(c.email ? { email: c.email } : {}),
  };

  return (
    <div className="max-w-3xl mx-auto px-6 sm:px-8 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="mb-12">
        <p className="text-primary text-xs font-semibold tracking-[0.25em] uppercase mb-2">Hakkımızda</p>
        <h1 className="font-serif text-4xl md:text-5xl text-text mb-5 text-balance">Fotoğrafı bilen ellerde basılır</h1>
        <p className="text-lg text-text leading-relaxed">
          AnıBaskı, 1998&apos;den beri fotoğrafçılık yapan bir stüdyonun internet üzerinden fotoğraf baskı mağazası.
          Siparişleriniz fotoğrafçı gözüyle hazırlanır, Ankara&apos;daki laboratuvarımızda basılır.
        </p>
      </header>

      <section className="mb-12">
        <h2 className="font-serif text-2xl text-text mb-4">Hikâyemiz</h2>
        <div className="space-y-4 text-text leading-relaxed text-pretty">
          <p>
            Fotoğrafçılığa 1998&apos;de, Ankara&apos;da bir stüdyonun tezgâhında başladık. Film banyosundan dijital
            baskıya, karanlık odadan bugünün laboratuvar makinelerine kadar her aşamayı içeriden yaşadık.
          </p>
          <p>
            Yıllar içinde sayısız düğün, mezuniyet ve aile fotoğrafını bastık. Telefonlarda biriken fotoğrafların hiç
            basılmadan kaybolduğunu gördükçe AnıBaskı&apos;yı kurduk. Amacımız aynı özeni, dükkâna gelmeden herkesin
            ulaşabileceği bir yerde sunmak.
          </p>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="font-serif text-2xl text-text mb-6">Baskılarınız nasıl hazırlanır</h2>
        <dl className="divide-y divide-border border-y border-border">
          {PROCESS.map((p) => (
            <div key={p.title} className="py-5 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="font-semibold text-text mb-1 sm:mb-0">{p.title}</dt>
              <dd className="text-text-light leading-relaxed">{p.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-bg border border-border rounded-2xl p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-text mb-4">Dükkânımız</h2>
        <address className="not-italic space-y-1 text-text leading-relaxed">
          {c.address && <p>{c.address}</p>}
          {c.workingHours && <p className="text-text-light">{c.workingHours}</p>}
        </address>
        <p className="mt-4 text-sm text-text-light">
          Online siparişleriniz için:{" "}
          {phone && (
            <a href={`tel:${phone.replace(/\s/g, "")}`} className="text-primary font-semibold hover:underline">
              {phone}
            </a>
          )}
          {phone && c.email && " · "}
          {c.email && (
            <a href={`mailto:${c.email}`} className="text-primary font-semibold hover:underline">
              {c.email}
            </a>
          )}
        </p>
        <Link
          href="/kategoriler/fotograf-baskilari"
          className="mt-6 inline-flex items-center px-6 py-3 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-full transition-colors"
        >
          Fotoğraf baskılarına göz at
        </Link>
      </section>
    </div>
  );
}
