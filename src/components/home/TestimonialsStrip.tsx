import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/server";
import { abbreviateName } from "@/lib/displayName";

// Yalnız admin'in onayladığı GERÇEK yorumlar. Hiç yoksa bölüm hiç çıkmaz
// (uydurma yorum/rozet Ticari Reklam Yönetmeliği'ne aykırı).
type Row = {
  id: string;
  rating: number;
  body: string;
  verifiedPurchase: boolean;
  product: { name: string; slug: string } | null;
  profile: { fullName: string | null } | null;
};

export default async function TestimonialsStrip() {
  const { data } = await createAdminClient()
    .from("product_reviews")
    .select(`id, rating, body, "verifiedPurchase",
      product:products!product_reviews_productId_fkey(name, slug),
      profile:profiles!product_reviews_userId_fkey("fullName")`)
    .eq("isApproved", true)
    .gte("rating", 4)
    .not("body", "is", null)
    .order("createdAt", { ascending: false })
    .limit(4);

  const reviews = ((data ?? []) as unknown as Row[]).filter((r) => r.body.trim());
  if (!reviews.length) return null;

  return (
    <section className="py-24 px-4 sm:px-8 bg-bg">
      <div className="max-w-7xl mx-auto">
        <h2 className="font-serif text-3xl md:text-5xl text-text text-center mb-14 text-balance">Müşterilerimiz ne diyor</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {reviews.map((r) => (
            <figure key={r.id} className="bg-white rounded-2xl border border-border p-6 flex flex-col gap-4">
              <p className="text-accent text-base leading-none" aria-label={`${r.rating} yıldız`}>
                {"★".repeat(r.rating)}
              </p>
              <blockquote className="text-sm text-text leading-relaxed flex-1 text-pretty">“{r.body.trim()}”</blockquote>
              <figcaption className="border-t border-border pt-4 text-sm">
                <span className="font-semibold text-text">{abbreviateName(r.profile?.fullName, "Müşterimiz")}</span>
                {r.product && (
                  <>
                    {" · "}
                    <Link href={`/urunler/${r.product.slug}`} className="text-text-light hover:text-primary transition-colors">
                      {r.product.name}
                    </Link>
                  </>
                )}
                {r.verifiedPurchase && <span className="block text-xs text-text-light mt-1">Satın alarak yorum yaptı</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
