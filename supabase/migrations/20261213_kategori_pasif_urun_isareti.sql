-- Kategori pasife alınınca, başka aktif kategorisi olmayan ürünler de pasife alınır.
-- Bu kolon, ürünü HANGİ kategorinin kapattığını tutar; kategori yeniden açılınca
-- yalnız bu işaretli ürünler geri açılır (önceden elle pasif bırakılanlar kapalı kalır).
-- Admin ürünü elle açıp/kapatınca işaret temizlenir. Kategori silinirse null olur. İdempotent.
alter table products add column if not exists deactivated_by_category text
  references categories(id) on delete set null;
comment on column products.deactivated_by_category is 'Ürünü pasife alan kategori (kategori açılınca ürün geri açılır); null = elle/hiç';
create index if not exists products_deactivated_by_category_idx on products (deactivated_by_category)
  where deactivated_by_category is not null;
