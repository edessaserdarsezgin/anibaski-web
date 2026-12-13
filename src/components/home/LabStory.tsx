import Link from "next/link";

// Ana sayfa: rakiplerden ayrıştıran güvence — fotoğrafçı + kendi laboratuvarı + fiziksel dükkân.
// İddialar /hakkimizda sayfasıyla aynı; birini değiştirirsen ötekini de güncelle.
const FACTS = [
  { title: "1998'den beri fotoğrafçıyız", text: "Her fotoğraf baskıdan önce bir fotoğrafçının gözünden geçer." },
  { title: "Fujifilm fotoğraf kağıdı", text: "Noritsu laboratuvarımızda banyolu baskı, 30x90 cm'ye kadar." },
  { title: "Ankara'da dükkânımız var", text: "Aydınlıkevler'de, 1998'den beri aynı işi yapıyoruz." },
];

export default function LabStory() {
  return (
    <section className="py-24 px-6 sm:px-8 bg-bg">
      <div className="max-w-5xl mx-auto grid md:grid-cols-[1fr_1.3fr] gap-10 md:gap-16 items-start">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.25em] uppercase mb-4">Laboratuvarımız</p>
          <h2 className="font-serif text-3xl md:text-4xl text-text mb-4 text-balance">Fotoğrafçıların elinden çıkar</h2>
          <p className="text-text-light leading-relaxed mb-6">
            Baskılarınızı bir matbaa değil, fotoğraf stüdyosu hazırlar. Gerçek fotoğraf kağıdı, gerçek laboratuvar.
          </p>
          <Link href="/hakkimizda" className="text-sm font-semibold text-primary hover:underline">
            Hikâyemizi okuyun →
          </Link>
        </div>
        <dl className="divide-y divide-border border-y border-border">
          {FACTS.map((f) => (
            <div key={f.title} className="py-5">
              <dt className="font-serif text-xl text-text mb-1">{f.title}</dt>
              <dd className="text-text-light leading-relaxed">{f.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
