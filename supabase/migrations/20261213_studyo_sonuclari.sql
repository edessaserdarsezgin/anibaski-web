-- AI Stüdyo sonuçlarını sakla: indirme kaldırıldı, sonuç yalnız baskıya gider.
-- result_path = R2 anahtarı (studio/<userId>/<uuid>.webp), result_expires_at sonrası photo-retention cron'u siler.
-- İdempotent.
alter table public.studio_jobs add column if not exists result_path text;
alter table public.studio_jobs add column if not exists result_expires_at timestamptz;
create index if not exists studio_jobs_results_idx
  on public.studio_jobs ("userId", "createdAt" desc) where result_path is not null;
