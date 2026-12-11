-- Kapıda ödeme açık/kapalı ayarı (2026-12-11)
-- 1) Genel anahtar: shipping_settings.cod_enabled — kapalıyken hiçbir siparişte kapıda ödeme sunulmaz.
-- 2) Ürün bazında: products.cod_allowed — kişiye özel/pahalı ürünlerde (ör. Gizli Portre) kapatılır;
--    sepette böyle bir ürün varsa kapıda ödeme sunulmaz.
-- İkisi de varsayılan TRUE → uygulandığı an mevcut davranış değişmez. İdempotent.

alter table public.shipping_settings
  add column if not exists cod_enabled boolean not null default true;

alter table public.products
  add column if not exists cod_allowed boolean not null default true;

comment on column public.shipping_settings.cod_enabled is 'Kapıda ödeme genel anahtarı (false = hiçbir siparişte sunulmaz)';
comment on column public.products.cod_allowed is 'Bu ürün sepetteyken kapıda ödeme sunulur mu';
