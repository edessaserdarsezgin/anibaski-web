import { NextResponse } from "next/server";
import { getSettings, tierRule } from "@/lib/studioCredits";

// Sipariş kredisi kademe kuralı — sepet barı ve stüdyo mesajı için public (hassas değil).
export async function GET() {
  return NextResponse.json(tierRule(await getSettings()));
}
