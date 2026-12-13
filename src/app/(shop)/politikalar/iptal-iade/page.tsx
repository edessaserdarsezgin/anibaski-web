import { pageMetadata } from "@/lib/seo";
import { getCompanyInfo } from "@/lib/company";

export function generateMetadata() {
  return pageMetadata("/politikalar/iptal-iade");
}

export default async function IptalIadePage() {
  const { email } = await getCompanyInfo();
  return (
    <article>
      <h1>İptal ve İade Politikası</h1>
      <p className="text-xs text-text-light">Son güncelleme: Ocak 2026</p>

      <h2>1. Genel Bilgi</h2>
      <p>
        AnıBaskı olarak sunduğumuz ürünlerin tamamı, müşterilerimizin yüklediği fotoğraflar kullanılarak
        kişiye özel üretilmektedir. Bu nedenle ürünlerimiz, 6502 sayılı Tüketicinin Korunması Hakkında Kanun
        ve Mesafeli Sözleşmeler Yönetmeliği&apos;nin 15. maddesi (f) bendi uyarınca &quot;tüketicinin istekleri veya
        açıkça onun kişisel ihtiyaçları doğrultusunda hazırlanan mallara&quot; ilişkin cayma hakkı istisnası
        kapsamındadır.
      </p>

      <h2>2. Sipariş İptali</h2>
      <h3>2.1 Müşteri Tarafından İptal</h3>
      <p>
        Siparişiniz <strong>Beklemede (PENDING)</strong> aşamasındayken hesabınız üzerinden iptal talebinde
        bulunabilirsiniz. İptal talebiniz ekibimiz tarafından incelenir:
      </p>
      <ul>
        <li>Üretim başlamamışsa iptal talebiniz onaylanır ve ödemeniz iade edilir.</li>
        <li>Üretim başlamışsa iptal talebiniz reddedilebilir. Bu durumda WhatsApp veya e-posta ile bilgilendirilirsiniz.</li>
      </ul>
      <p>
        Sipariş <strong>Hazırlanıyor, Kargoda veya Teslim Edildi</strong> aşamasına geçtikten sonra
        iptal talebi oluşturulamaz.
      </p>

      <h3>2.2 Üretim Başlamadan İptal Süreci</h3>
      <ol>
        <li>Sipariş detay sayfasından &quot;İptal Talep Et&quot; butonuna tıklayın.</li>
        <li>Talebiniz incelemeye alınır (en geç 1 iş günü).</li>
        <li>Onay durumunda ödemeniz 5–10 iş günü içinde kredi kartınıza veya banka hesabınıza iade edilir.</li>
      </ol>

      <h2>3. İade Koşulları</h2>
      <h3>3.1 Kişiselleştirilmiş Ürünler</h3>
      <p>
        Fotoğraf baskı, kanvas tablo, fotokitap, polaroid ve müşteri tarafından özelleştirilen diğer ürünler
        <strong> iade alınmamaktadır</strong>. Yasal cayma hakkı bu ürünler için geçerli değildir.
      </p>

      <h3>3.2 Üretim Hatası veya Hasar</h3>
      <p>
        Siparişiniz tarafımızdan kaynaklanan bir üretim hatası veya kargo hasarı nedeniyle kusurlu
        ulaştıysa iade veya yeniden üretim hakkına sahipsiniz. Bu durumlarda:
      </p>
      <ul>
        <li>Ürünün fotoğraflarını çekerek teslimattan itibaren <strong>3 gün içinde</strong> <strong>{email}</strong> adresine bildirin.</li>
        <li>İnceleme sonucunda ürününüz yeniden üretilir ve gönderilir veya tam ücret iade edilir.</li>
      </ul>

      <h3>3.3 Yanlış Ürün Teslimatı</h3>
      <p>
        Siparişinizden farklı bir ürün teslim edilmişse, teslimattan itibaren 3 gün içinde bizimle iletişime
        geçin. Doğru ürün en kısa sürede gönderilir.
      </p>

      <h2>4. İade Süreci (Uygun Durumlarda)</h2>
      <ol>
        <li><strong>{email}</strong> adresine fotoğraf ve sipariş numarası ile başvurun.</li>
        <li>İnceleme sonucu 2 iş günü içinde bildirilir.</li>
        <li>Onaylanan iadelerde tutar, ödeme yönteminize göre 5–10 iş günü içinde aktarılır.</li>
      </ol>

      <h2>5. İletişim</h2>
      <p>
        Sorularınız için: <strong>{email}</strong>
      </p>
    </article>
  );
}
