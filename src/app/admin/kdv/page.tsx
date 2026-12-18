import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { readTaxSettings } from "@/lib/vatSettings";
import { PageHeader } from "../_shell/ui";
import TaxSettingsForm from "./TaxSettingsForm";

export const metadata = { title: "KDV | Admin" };

export default async function KdvPage() {
  noStore();
  const db = createAdminClient();
  const [settings, { data: cats }, { data: prods }] = await Promise.all([
    readTaxSettings(),
    db.from("categories").select("id, name, vat_rate").not("vat_rate", "is", null).order("name"),
    db.from("products").select("id, name, vat_rate").not("vat_rate", "is", null).order("name"),
  ]);
  const overrides = [
    ...(cats ?? []).map((c) => ({ key: `c-${c.id}`, kind: "Kategori", name: c.name as string, rate: Number(c.vat_rate), href: "/admin/kategoriler" })),
    ...(prods ?? []).map((p) => ({ key: `p-${p.id}`, kind: "Ürün", name: p.name as string, rate: Number(p.vat_rate), href: `/admin/urunler/${p.id}/duzenle` })),
  ];

  return (
    <div className="max-w-3xl">
      <PageHeader title="KDV" meta="Site fiyatları KDV dahildir. Faturadaki KDV hariç tutar ve KDV bu oranlardan hesaplanır." />
      <TaxSettingsForm initial={settings} />

      <section className="mt-6 bg-white rounded-2xl border border-border p-5 md:p-6">
        <h2 className="font-serif text-lg text-text">Özel oranlar</h2>
        <p className="mt-1 text-sm text-text-light">
          Oran önce üründe, yoksa kategoride (üst kategoriler dahil), o da yoksa genel orandan alınır.
          Kategori ya da ürün düzenleme ekranındaki <b>KDV oranı</b> alanından atanır.
        </p>
        {overrides.length === 0 ? (
          <p className="mt-4 text-sm text-text-light">Özel oran yok; tüm ürünler genel oranla (%{settings.defaultVatRate}) satılıyor.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {overrides.map((o) => (
              <li key={o.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="text-text-light">{o.kind} · </span>
                  <Link href={o.href} className="text-text hover:text-primary underline-offset-2 hover:underline">{o.name}</Link>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-text">%{o.rate}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
