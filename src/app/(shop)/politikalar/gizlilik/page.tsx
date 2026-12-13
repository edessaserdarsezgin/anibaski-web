import { pageMetadata } from "@/lib/seo";
import { getCompanyInfo } from "@/lib/company";

export function generateMetadata() {
  return pageMetadata("/politikalar/gizlilik");
}

export default async function GizlilikPage() {
  const c = await getCompanyInfo();
  return (
    <article>
      <h1>Gizlilik Politikası ve KVKK Aydınlatma Metni</h1>
      <p className="text-xs text-text-light">Son güncelleme: Ocak 2026</p>

      <h2>1. Veri Sorumlusu</h2>
      <p>
        Bu aydınlatma metni, 6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) kapsamında
        <strong> {c.name}</strong>{c.address ? ` (${c.address})` : ""} (&quot;Şirket&quot;) tarafından hazırlanmıştır.
        Şirketimiz, kişisel verilerinizin işlenmesi konusunda veri sorumlusu sıfatını taşımaktadır.
      </p>

      <h2>2. İşlenen Kişisel Veriler</h2>
      <ul>
        <li><strong>Kimlik bilgileri:</strong> Ad, soyad</li>
        <li><strong>İletişim bilgileri:</strong> E-posta adresi, telefon numarası, teslimat/fatura adresi</li>
        <li><strong>Ödeme bilgileri:</strong> Ödeme işlemleri PCI-DSS uyumlu ödeme kuruluşları aracılığıyla gerçekleştirilir; kart bilgileri Şirketimizin sistemlerinde tutulmaz.</li>
        <li><strong>Sipariş ve işlem bilgileri:</strong> Satın alınan ürünler, sipariş geçmişi, yüklenen fotoğraflar</li>
        <li><strong>Teknik veriler:</strong> IP adresi, çerez verileri, tarayıcı bilgileri</li>
      </ul>

      <h2>3. Kişisel Verilerin İşlenme Amaçları</h2>
      <ul>
        <li>Siparişlerin alınması, işlenmesi ve teslimatının sağlanması</li>
        <li>Ödeme işlemlerinin gerçekleştirilmesi</li>
        <li>Sipariş durumu ve kargo bildirimleri (e-posta ve WhatsApp)</li>
        <li>Müşteri hizmetleri ve destek</li>
        <li>Yasal yükümlülüklerin yerine getirilmesi (vergi, fatura)</li>
        <li>İzniniz dahilinde pazarlama ve kampanya bildirimleri</li>
      </ul>

      <h2>4. Hukuki Dayanaklar</h2>
      <p>Kişisel verileriniz aşağıdaki hukuki dayanaklar çerçevesinde işlenmektedir:</p>
      <ul>
        <li>Sözleşmenin kurulması ve ifası (KVKK m.5/2-c)</li>
        <li>Hukuki yükümlülüklerin yerine getirilmesi (KVKK m.5/2-ç)</li>
        <li>Meşru menfaat (KVKK m.5/2-f)</li>
        <li>Açık rıza — yalnızca pazarlama iletişimi için (KVKK m.5/1)</li>
      </ul>

      <h2>5. Verilerin Aktarılması</h2>
      <p>
        Kişisel verileriniz; kargo firmaları, ödeme kuruluşları, bulut hizmet sağlayıcıları ve
        yasal zorunluluklar kapsamında ilgili kamu kurum ve kuruluşlarıyla paylaşılabilir.
        Yurt dışı aktarım yapılması durumunda KVKK&apos;nın 9. maddesi kapsamındaki güvenceler sağlanır.
      </p>

      <h2>6. Saklama Süreleri</h2>
      <ul>
        <li>Sipariş ve fatura kayıtları: 10 yıl (Vergi Usul Kanunu)</li>
        <li>Yüklenen fotoğraflar: Siparişin tesliminden 30 gün sonra silinir</li>
        <li>AI Stüdyo sonuçları: Oluşturulduktan 90 gün sonra silinir (stüdyoya yüklenen orijinal fotoğraf saklanmaz)</li>
        <li>Hesap bilgileri: Hesap silme talebine kadar</li>
        <li>Çerez verileri: Türlerine göre 30 gün ile 1 yıl arası</li>
      </ul>

      <h2>7. Çerezler (Cookies)</h2>
      <p>
        Web sitemizde zorunlu çerezler (oturum, güvenlik), tercih çerezleri ve analitik çerezler kullanılmaktadır.
        Çerez tercihlerinizi site alt kısmındaki banner üzerinden yönetebilirsiniz.
      </p>
      <p>
        Ziyaret istatistikleri (hangi sayfaların ne sıklıkla görüntülendiği) kendi sunucumuzda çalışan,
        çerez kullanmayan Umami aracıyla isimsiz olarak ölçülür; bu veriler kimliğinizle ilişkilendirilmez
        ve üçüncü kişilerle paylaşılmaz.
      </p>

      <h2>8. KVKK Kapsamındaki Haklarınız</h2>
      <p>KVKK&apos;nın 11. maddesi uyarınca aşağıdaki haklara sahipsiniz:</p>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
        <li>İşlenmişse bilgi talep etme</li>
        <li>İşlenme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme</li>
        <li>Yurt içinde / dışında aktarıldığı üçüncü kişileri bilme</li>
        <li>Eksik veya yanlış işlenmiş verilerin düzeltilmesini isteme</li>
        <li>KVKK&apos;nın 7. maddesi çerçevesinde silinmesini talep etme</li>
        <li>İşlemenin münhasıran otomatik sistemler üzerinden yapılması halinde aleyhinize sonuç doğurmasına itiraz etme</li>
        <li>Kanuna aykırı işleme nedeniyle zarara uğramanız halinde zararın giderilmesini talep etme</li>
      </ul>
      <p>
        Haklarınızı kullanmak için <strong>{c.email}</strong> adresine yazılı başvuruda bulunabilirsiniz.
      </p>

      <h2>9. İletişim</h2>
      <p>
        Gizlilik politikamıza ilişkin sorularınız için: <strong>{c.email}</strong>
      </p>
    </article>
  );
}
