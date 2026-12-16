import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CheckoutClient from "./CheckoutClient";
import PhoneRequiredForm from "./PhoneRequiredForm";
import { getShippingSettings } from "@/lib/shipping";
import { getCompanyInfo, sellerForContracts } from "@/lib/company";

export const metadata = { title: "Ödeme", robots: { index: false, follow: false } };

export default async function OdemePage({ searchParams }: { searchParams: Promise<{ fail?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris?redirect=/odeme");

  // PayTR başarısız ödemede merchant_fail_url=/odeme?fail=1'e döner
  const paymentFailed = (await searchParams).fail === "1";

  const [{ data: addresses }, { data: profile }, shippingSettings, company] = await Promise.all([
    supabase.from("addresses").select("*").eq("userId", user.id).order("title", { ascending: true }),
    supabase.from("profiles").select("fullName, phone, landline").eq("id", user.id).single(),
    getShippingSettings(),
    getCompanyInfo(),
  ]);

  if (!profile?.phone) {
    const p = profile as { fullName?: string | null; landline?: string | null } | null;
    return <PhoneRequiredForm fullName={p?.fullName ?? ""} landline={p?.landline ?? null} />;
  }

  return <CheckoutClient
    initialAddresses={addresses ?? []}
    shippingFee={shippingSettings.shippingFee}
    freeShippingThreshold={shippingSettings.freeShippingThreshold}
    codFee={shippingSettings.codFee}
    userEmail={user.email ?? ""}
    userFullName={(profile as { fullName?: string | null })?.fullName ?? ""}
    userPhone={profile.phone}
    seller={sellerForContracts(company)}
    paymentFailed={paymentFailed}
  />;
}
