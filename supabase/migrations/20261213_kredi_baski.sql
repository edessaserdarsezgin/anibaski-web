-- Kredi baskı: 1 kredi = bir 10x15 baskı, yalnız ücretli bir siparişle birlikte gönderilir.
-- 1) Gizli (pasif) ürün — vitrinde görünmez; sipariş/sepet kodu sabit id ile tanır (src/lib/creditPrint.ts).
-- 2) orders.credits_used — siparişte harcanan kredi (kapıda ödemede oluşturmada, kartta ödeme onayında düşülür).
-- 3) İptalde iade grant'ı sipariş başına bir kez (source='refund').
-- İdempotent.
insert into public.products (id, name, slug, "basePrice", "categoryId", "photoCount", "isActive", cod_allowed, description)
values ('kredi-baski-10x15', '10x15 Kredi Baskı', 'kredi-baski-10x15', 0,
        'a7ffa62f-8106-4299-8315-70f3b22c6128', 1, false, true,
        'Kredi ile alınan 10x15 fotoğraf baskısı. Her fotoğraf 1 kredi; ücretli bir siparişle birlikte gönderilir.')
on conflict (id) do nothing;

alter table public.orders add column if not exists credits_used integer not null default 0;

create unique index if not exists studio_credit_grants_refund_uniq
  on public.studio_credit_grants ("orderId") where source = 'refund' and "orderId" is not null;
