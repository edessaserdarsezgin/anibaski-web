import type { MetadataRoute } from "next";
import { isAiStudioEnabled } from "@/lib/aiStudio";
import { createAdminClient } from "@/lib/supabase/server";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Derlemede bir kez üretilip donmasın: yeni ürün/kategori ve AI aç/kapa 10 dk içinde yansısın (CACHE_TTL.content).
export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = createAdminClient();

  const aiEnabled = await isAiStudioEnabled();
  const [{ data: products }, { data: categories }, { data: collections }] = await Promise.all([
    db.from("products").select("slug, createdAt").eq("isActive", true),
    db.from("categories").select("slug, createdAt").eq("is_active", true),
    db.from("collections").select("slug, updated_at").eq("is_active", true),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/urunler`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/koleksiyonlar`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    ...(aiEnabled ? [{ url: `${BASE}/studyo`, lastModified: new Date(), changeFrequency: "weekly" as const, priority: 0.7 }] : []),
    { url: `${BASE}/gizli-portre`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/hakkimizda`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.5 },
    { url: `${BASE}/urun-rehberi`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${BASE}/politikalar/gizlilik`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/politikalar/kullanim-kosullari`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/politikalar/iptal-iade`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/politikalar/mesafeli-satis-sozlesmesi`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
  ];

  const productRoutes: MetadataRoute.Sitemap = (products ?? []).map((p) => ({
    url: `${BASE}/urunler/${p.slug}`,
    lastModified: p.createdAt ? new Date(p.createdAt) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = (categories ?? []).map((c) => ({
    url: `${BASE}/kategoriler/${c.slug}`,
    lastModified: c.createdAt ? new Date(c.createdAt) : new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const collectionRoutes: MetadataRoute.Sitemap = (collections ?? []).map((c) => ({
    url: `${BASE}/koleksiyonlar/${c.slug}`,
    lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes, ...categoryRoutes, ...collectionRoutes];
}
