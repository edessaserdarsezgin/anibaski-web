import { pageMetadata } from "@/lib/seo";
import { getCompanyInfo } from "@/lib/company";

export function generateMetadata() {
  return pageMetadata("/politikalar/kullanim-kosullari");
}

export default async function KullanimKosullariPage() {
  const { email } = await getCompanyInfo();
  return (
    <article>
      <h1>Kullanım Koşulları</h1>
      <p className="text-xs text-text-light">Son güncelleme: Ocak 2026</p>

      <h2>1. Kabul</h2>
      <p>
        anibaski.com web sitesini kullanarak işbu Kullanım Koşulları&apos;nı kabul etmiş sayılırsınız.
        Koşulları kabul etmiyorsanız lütfen siteyi kullanmayınız.
      </p>

      <h2>2. Hizmet Kapsamı</h2>
      <p>
        AnıBaskı, kullanıcıların yüklediği fotoğraflar kullanılarak kişiye özel baskı ürünleri (fotoğraf
        baskı, kanvas tablo, fotokitap, polaroid vb.) sipariş edebileceği bir e-ticaret platformudur.
      </p>

      <h2>3. Hesap Güvenliği</h2>
      <ul>
        <li>Hesabınızın güvenliğinden siz sorumlusunuz.</li>
        <li>Şifrenizi kimseyle paylaşmayın.</li>
        <li>Hesabınızda yetkisiz erişim fark ederseniz hemen <strong>{email}</strong> adresine bildirin.</li>
      </ul>

      <h2>4. Fotoğraf Yükleme Kuralları</h2>
      <p>Platforma yüklediğiniz fotoğraflarla ilgili şu kurallara uymayı kabul edersiniz:</p>
      <ul>
        <li>Yalnızca telif hakkına sahip olduğunuz veya gerekli izinleri aldığınız fotoğrafları yükleyebilirsiniz.</li>
        <li>Üçüncü kişilerin fotoğraflarını izinsiz kullanamazsınız.</li>
        <li>Müstehcen, nefret içerikli, tehdit edici veya yasadışı görseller kesinlikle yasaktır.</li>
        <li>Yüklenen fotoğraflar yalnızca sipariş üretimi ve müşteri desteği amacıyla kullanılır.</li>
        <li>Fotoğraflarınız siparişin tesliminden 30 gün sonra sistemden silinir.</li>
      </ul>

      <h2>5. Fikri Mülkiyet</h2>
      <p>
        Site tasarımı, logo, içerik ve yazılım AnıBaskı&apos;ya aittir. İzinsiz kopyalanamaz, dağıtılamaz
        veya ticari amaçla kullanılamaz. Kullanıcılar yüklediği fotoğrafların telif haklarını saklı tutar.
      </p>

      <h2>6. Hizmet Kesintileri</h2>
      <p>
        Bakım, güncelleme veya teknik sorunlar nedeniyle hizmet geçici olarak kesilebilir.
        AnıBaskı bu kesintilerden doğan zararlar için sorumluluk kabul etmez.
      </p>

      <h2>7. Sorumluluk Sınırlaması</h2>
      <p>
        AnıBaskı&apos;nın sorumluluğu her halükarda ilgili sipariş tutarıyla sınırlıdır.
        Dolaylı, özel veya cezai zararlar için sorumluluk kabul edilmez.
      </p>

      <h2>8. Değişiklikler</h2>
      <p>
        AnıBaskı, kullanım koşullarını önceden bildirmeksizin değiştirme hakkını saklı tutar.
        Güncel koşullar her zaman bu sayfada yayımlanır.
      </p>

      <h2>9. Uygulanacak Hukuk</h2>
      <p>İşbu koşullar Türkiye Cumhuriyeti hukukuna tabidir.</p>

      <h2>10. İletişim</h2>
      <p>
        Sorularınız için: <strong>{email}</strong>
      </p>
    </article>
  );
}
