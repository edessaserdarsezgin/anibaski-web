import Link from "next/link";
import { isFulfilledSale } from "@/lib/saleRules";
import { unstable_noStore as noStore } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import RoleSelect from "./RoleSelect";
import { isAiStudioEnabled } from "@/lib/aiStudio";
import { displayPhone } from "@/lib/phone";
import { PageHeader, TablePanel, Th, EmptyState, money } from "../_shell/ui";
import UserDelete from "./UserDelete";
import { MemberActionBar, MemberCheck, MemberCheckAll, MemberSelection } from "./MemberSelection";

export const metadata = { title: "Üyeler | Admin" };

const ROLE_COLOR: Record<string, string> = {
  ADMIN: "bg-primary/10 text-primary border-primary/20",
  CUSTOMER: "bg-bg text-text-light border-border",
};

type Profile = {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  role: string;
  createdAt: string;
};

type OrderRow = { userId: string; total: number; discountCode: string | null; discountAmount: number | string | null };

type Props = { searchParams: Promise<{ q?: string }> };

export default async function AdminUyelerPage({ searchParams }: Props) {
  noStore();
  const { q } = await searchParams;
  const supabase = createAdminClient();

  const [{ data: profiles }, { data: orders }, { data: jobs }, aiEnabled] = await Promise.all([
    supabase.from("profiles").select(`id, email, "fullName", phone, role, "createdAt"`).order("createdAt", { ascending: false }),
    supabase.from("orders").select(`"userId", total, discountCode:discount_code, discountAmount:discount_amount, "paymentMethod", "paymentStatus", status`),
    supabase.from("studio_jobs").select(`"userId", status`),
    isAiStudioEnabled(),
  ]);

  // Üyenin gerçekleşen alışverişleri: ödenmiş ve iptal edilmemiş (ortak satış kuralı)
  const completed = (orders ?? []).filter(isFulfilledSale);
  const stats = completed.reduce<Record<string, { count: number; total: number; coupon: number; saved: number }>>((acc, o: OrderRow) => {
    const k = o.userId;
    if (!acc[k]) acc[k] = { count: 0, total: 0, coupon: 0, saved: 0 };
    acc[k].count += 1;
    acc[k].total += Number(o.total);
    if (o.discountCode) { acc[k].coupon += 1; acc[k].saved += Number(o.discountAmount ?? 0); }
    return acc;
  }, {});

  const aiStats = (jobs ?? []).reduce<Record<string, number>>((acc, j: { userId: string; status: string }) => {
    if (j.status === "success") acc[j.userId] = (acc[j.userId] ?? 0) + 1;
    return acc;
  }, {});

  const allUsers: Profile[] = (profiles ?? []) as Profile[];
  const needle = q?.trim().toLocaleLowerCase("tr") ?? "";
  const digits = needle.replace(/\D/g, "");
  const users = needle
    ? allUsers.filter((u) =>
        [u.fullName, u.email].some((v) => v?.toLocaleLowerCase("tr").includes(needle)) ||
        (digits.length >= 3 && (u.phone ?? "").replace(/\D/g, "").includes(digits)))
    : allUsers;
  const joined = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
  const emptyText = allUsers.length ? "Aramaya uyan üye yok." : "Henüz üye yok.";

  return (
    <MemberSelection ids={users.map((u) => u.id)}>
      <PageHeader
        title="Üyeler"
        meta={needle ? `${users.length} / ${allUsers.length} üye` : `Toplam ${allUsers.length} üye`}
      />

      <form role="search" className="mb-6 flex gap-2 max-w-md">
        <label htmlFor="uye-ara" className="sr-only">Üye ara</label>
        <input
          id="uye-ara" name="q" type="search" defaultValue={q ?? ""}
          placeholder="Ad, e-posta ya da telefon"
          className="flex-1 min-w-0 rounded-lg border border-border bg-white px-4 py-2.5 text-base md:text-sm text-text outline-none focus:border-primary"
        />
        <button type="submit" className="rounded-lg bg-text px-4 text-sm font-semibold text-white hover:bg-text/90">Ara</button>
        {needle && <Link href="/admin/uyeler" className="self-center text-sm font-semibold text-text-light hover:text-text">Temizle</Link>}
      </form>

      {users.length > 0 && <MemberActionBar />}

      {/* Mobil kart düzeni */}
      <div className="md:hidden flex flex-col gap-3">
        {!users.length ? <EmptyState card>{emptyText}</EmptyState> : users.map((u) => {
          const stat = stats[u.id];
          return (
            <div key={u.id} className="bg-white rounded-2xl border border-border p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="pt-1"><MemberCheck id={u.id} name={u.fullName || u.email} /></div>
                <Link href={`/admin/uyeler/${u.id}`} className="min-w-0 flex-1">
                  <p className="font-semibold text-text truncate">{u.fullName || "İsimsiz"}</p>
                  <p className="text-xs text-text-light truncate">{u.email}</p>
                  <p className="text-xs text-text-light mt-0.5">{u.phone ? displayPhone(u.phone) : "Telefon yok"} · {joined(u.createdAt)}</p>
                </Link>
                <RoleSelect userId={u.id} currentRole={u.role} colorMap={ROLE_COLOR} />
              </div>

              <dl className={`grid gap-2 border-t border-border pt-3 text-center ${aiEnabled ? "grid-cols-4" : "grid-cols-3"}`}>
                <div><dt className="text-xs text-text-light">Sipariş</dt><dd className="font-semibold text-sm text-text">{stat?.count ?? 0}</dd></div>
                <div><dt className="text-xs text-text-light">Harcama</dt><dd className="font-semibold text-sm text-primary">{stat ? money(stat.total) : "0 ₺"}</dd></div>
                <div><dt className="text-xs text-text-light">Kupon</dt><dd className="font-semibold text-sm text-text">{stat?.coupon ?? 0}</dd></div>
                {aiEnabled && <div><dt className="text-xs text-text-light">AI</dt><dd className="font-semibold text-sm text-text">{aiStats[u.id] ?? 0}</dd></div>}
              </dl>

              <div className="flex items-center justify-between border-t border-border pt-2">
                <UserDelete userId={u.id} userName={u.fullName || u.email} />
                <Link href={`/admin/uyeler/${u.id}`} className="text-sm text-primary font-semibold py-1">Detay</Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Masaüstü tablo */}
      <TablePanel empty={users.length ? undefined : <EmptyState>{emptyText}</EmptyState>}>
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-bg">
            <tr className="text-text-light">
              <th className="pl-6 pr-2 py-3 w-8"><MemberCheckAll /></th>
              <Th>Üye</Th>
              <Th>Telefon</Th>
              <Th>Üyelik</Th>
              <Th align="center">Sipariş</Th>
              <Th align="right">Toplam harcama</Th>
              <Th align="center">Kupon</Th>
              {aiEnabled && <Th align="center">AI</Th>}
              <Th>Rol</Th>
              <Th><span className="sr-only">İşlemler</span></Th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const stat = stats[u.id];
              return (
                <tr key={u.id} className="border-b border-border last:border-0 hover:bg-bg transition-colors">
                  <td className="pl-6 pr-2 py-3"><MemberCheck id={u.id} name={u.fullName || u.email} /></td>
                  <td className="pl-2 pr-4 py-3">
                    <Link href={`/admin/uyeler/${u.id}`} className="text-text font-semibold hover:text-primary">{u.fullName || "İsimsiz"}</Link>
                    <p className="text-xs text-text-light">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-text-light whitespace-nowrap tabular-nums">{u.phone ? displayPhone(u.phone) : "Yok"}</td>
                  <td className="px-4 py-3 text-text-light text-xs whitespace-nowrap">{joined(u.createdAt)}</td>
                  <td className="px-4 py-3 text-center tabular-nums">{stat?.count ?? 0}</td>
                  <td className="px-4 py-3 text-right font-semibold text-primary tabular-nums">{stat ? money(stat.total) : "0 ₺"}</td>
                  <td className="px-4 py-3 text-center text-text-light tabular-nums">{stat?.coupon ?? 0}</td>
                  {aiEnabled && <td className="px-4 py-3 text-center text-text-light tabular-nums">{aiStats[u.id] ?? 0}</td>}
                  <td className="px-4 py-3">
                    <RoleSelect userId={u.id} currentRole={u.role} colorMap={ROLE_COLOR} />
                  </td>
                  <td className="pl-4 pr-6 py-3">
                    <div className="flex items-center gap-4 justify-end">
                      <UserDelete userId={u.id} userName={u.fullName || u.email} />
                      <Link href={`/admin/uyeler/${u.id}`} className="text-xs text-primary hover:underline font-semibold">Detay</Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TablePanel>
    </MemberSelection>
  );
}
