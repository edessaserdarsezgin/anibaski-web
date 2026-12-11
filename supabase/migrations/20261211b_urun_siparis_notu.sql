-- Ürün bazında "sipariş sonrası not": sipariş verildikten sonra müşteriye gösterilen kısa metin
-- (WhatsApp sipariş mesajı, sipariş tamamlandı sayfası, admin sipariş e-postası).
-- Örn. Gizli Portre: "Tasarımlarınız 2–3 saat içinde hazırlanıp WhatsApp'tan gönderilecek..."
-- Boş (null) = genel akış metni kullanılır. İdempotent.
alter table products add column if not exists order_note text;
comment on column products.order_note is 'Sipariş sonrası müşteriye gösterilen ürün notu (null = genel metin)';
