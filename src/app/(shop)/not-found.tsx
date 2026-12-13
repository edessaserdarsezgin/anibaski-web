import type { Metadata } from "next";
import NotFoundContent from "@/components/notFound/NotFoundContent";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

// (shop) içindeki notFound() çağrıları: header/footer layout'tan gelir.
export default function ShopNotFound() {
  return <NotFoundContent />;
}
