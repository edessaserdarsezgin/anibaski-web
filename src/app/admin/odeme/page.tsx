import { unstable_noStore as noStore } from "next/cache";
import { readPaymentSettings, lastPaytrFeeRate } from "@/lib/paymentSettings";
import { PageHeader } from "../_shell/ui";
import PaymentSettingsForm from "./PaymentSettingsForm";

export const metadata = { title: "Ödeme | Admin" };

export default async function OdemePage() {
  noStore();
  const [settings, lastRate] = await Promise.all([readPaymentSettings(), lastPaytrFeeRate()]);
  const paytrReady = !!(process.env.PAYTR_MERCHANT_ID && process.env.PAYTR_MERCHANT_KEY && process.env.PAYTR_MERCHANT_SALT);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Ödeme" meta="Ödeme yöntemlerinin size maliyeti. Raporlar'daki “Elinize geçen” tutar bunlarla hesaplanır." />
      {!paytrReady && (
        <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          PayTR bilgileri tanımlı değil; gerçek komisyon çekilemez, yalnız aşağıdaki oranla tahmin edilir.
        </p>
      )}
      <PaymentSettingsForm initial={settings} lastRate={lastRate} />
    </div>
  );
}
