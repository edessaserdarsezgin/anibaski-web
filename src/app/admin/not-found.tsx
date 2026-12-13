import Link from "next/link";

// Admin içindeki notFound(): kök 404'ün mağaza header/footer'ı admin layout'una girmesin.
export default function AdminNotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-serif text-3xl text-text">Kayıt bulunamadı</h1>
      <p className="mt-2 text-text-light">Aradığınız kayıt silinmiş ya da adres hatalı olabilir.</p>
      <Link href="/admin" className="inline-block mt-6 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover transition-colors">
        Panele dön
      </Link>
    </div>
  );
}
