-- AI Stüdyo aç/kapa anahtarı (admin Kredi Ayarları). Kapalıyken AI ile ilgili her şey gizlenir, krediler (baskı) çalışmaya devam eder.
-- İdempotent; varsayılan açık (mevcut davranış).
alter table public.studio_settings add column if not exists ai_enabled boolean not null default true;
