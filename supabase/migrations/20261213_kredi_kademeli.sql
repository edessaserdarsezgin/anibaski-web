-- AI/baskı kredisi yeni modeli (2026-12-13):
-- * Kademeli sipariş kredisi: order_threshold = başlangıç (750 ₺), order_credit_step = adım (250 ₺),
--   order_credit_max = sipariş başına tavan (10). Hesap: src/lib/creditTiers.ts
-- * trial_credits = yeni üyeye verilen GERÇEK kredi (source='signup'), expiry_days = 365.
-- * daily_ai_limit = kredi olsa da günlük en fazla AI işlemi (GPU kotası koruması).
-- * Kullanılmayan eski alanlar (daily_free, order_credit_amount, max_earned_balance) artık okunmuyor.
-- Idempotent.

alter table studio_settings add column if not exists order_credit_step numeric not null default 250;
alter table studio_settings add column if not exists order_credit_max integer not null default 10;
alter table studio_settings add column if not exists daily_ai_limit integer not null default 5;

update studio_settings
   set order_threshold = 750, order_credit_step = 250, order_credit_max = 10,
       trial_credits = 1, expiry_days = 365, daily_ai_limit = 5
 where id = 1;

-- Üye başına tek "hoş geldin" kredisi; sipariş başına tek sipariş kredisi (callback iki kez gelse de).
create unique index if not exists studio_credit_grants_signup_uniq
  on studio_credit_grants ("userId") where source = 'signup';
create unique index if not exists studio_credit_grants_order_uniq
  on studio_credit_grants ("orderId") where source = 'order' and "orderId" is not null;
