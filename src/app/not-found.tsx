import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import NotFoundContent from "@/components/notFound/NotFoundContent";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

// Hiçbir route'a uymayan adresler: (shop) layout'u devrede olmadığından header/footer burada.
export default function NotFound() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <NotFoundContent />
      </main>
      <Footer />
    </>
  );
}
