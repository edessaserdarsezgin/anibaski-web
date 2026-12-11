import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getShippingSettings } from "@/lib/shipping";
import { codAvailability } from "@/lib/cod";

// Ödeme sayfası için: sepette kapıda ödeme sunulur mu? (bilgilendirici — asıl zorlama orders/route.ts'te)
export async function POST(req: NextRequest) {
  const { productIds } = (await req.json()) as { productIds?: string[] };
  const ids = [...new Set((productIds ?? []).filter((id) => typeof id === "string" && id))];

  const [ship, { data: products }] = await Promise.all([
    getShippingSettings(),
    ids.length
      ? createAdminClient().from("products").select("name, cod_allowed").in("id", ids)
      : Promise.resolve({ data: [] as { name: string; cod_allowed: boolean | null }[] }),
  ]);

  const result = codAvailability(ship.codEnabled, products ?? []);
  return NextResponse.json(result.available ? { available: true } : { available: false, reason: result.reason });
}
