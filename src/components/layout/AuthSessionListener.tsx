"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function cartKey(userId: string) {
  return `cart_user_${userId}`;
}

export default function AuthSessionListener() {
  const router = useRouter();
  const currentUserRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user?.id ?? null;

      if ((event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") && userId) {
        currentUserRef.current = userId;
      }

      if (event === "SIGNED_IN" && userId) {
        // Supabase SIGNED_IN'i yalnız girişte değil, sayfa yüklenince ve sekmeye/uygulamaya dönünce
        // oturumu yeniden doğruladığında da yayınlar. Aynı kullanıcının süren oturumunda kayıtlı sepet
        // geri yüklenirse güncel sepetin üstüne yazar (silinen ürün geri gelir) → yalnız gerçek girişte.
        const isNewLogin = currentUserRef.current !== userId;
        currentUserRef.current = userId;
        const saved = isNewLogin ? localStorage.getItem(cartKey(userId)) : null;
        if (saved !== null) {
          localStorage.setItem("cart", saved);
          // Kopya bir kez kullanılır; sonraki çıkışta yeniden kaydedilir
          localStorage.removeItem(cartKey(userId));
          window.dispatchEvent(new Event("cart-updated"));
        }
      }

      if (event === "SIGNED_OUT") {
        if (currentUserRef.current) {
          // Mevcut sepeti kullanıcı anahtarına kaydet, sonra temizle
          const cart = localStorage.getItem("cart") ?? "[]";
          localStorage.setItem(cartKey(currentUserRef.current), cart);
          localStorage.removeItem("cart");
          window.dispatchEvent(new Event("cart-updated"));
          currentUserRef.current = null;
        }
        router.refresh();
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  return null;
}
