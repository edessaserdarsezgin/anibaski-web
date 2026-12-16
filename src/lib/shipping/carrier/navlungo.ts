// src/lib/shipping/carrier/navlungo.ts — Navlungo Domestic v2.1 adaptörü.
//
// Doküman: https://domestic-docs.navlungo.com (v2.1). Navlungo bir agregatör: tek API,
// taşıyıcıyı `carrier_id` seçer. Navlungo'nun alan adları bu dosyanın dışına sızmaz.
//
// Kimlik: POST auth/api (username+password) → 8 saat geçerli Bearer token. Token modül
// düzeyinde önbelleklenir; 401 gelirse bir kez yenilenip istek tekrarlanır.
//
// İdempotency: reference_id = orders.id. Navlungo aynı reference_id'yi ikinci kez
// reddeder (422) — aynı sipariş iki kez kargoya verilemez.

import type { CarrierProvider } from "./provider";
import { CarrierError } from "./provider";
import type { CarrierId, Shipment, ShipmentRequest, ShipmentStatus } from "./types";
import { normalizePhone } from "@/lib/phone";

export type NavlungoConfig = {
  /** Sonunda / olmadan, ör. https://domestic-api-qa.navlungo.com/v2.1 */
  apiUrl: string;
  username: string;
  password: string;
  /** Adres Defteri'nde address_type=sender kaydının ID'si. */
  senderAddressId: number;
  /** Navlungo taşıyıcı ID'si (13 = Aras). */
  carrierId: number;
  /** Kapıda ödeme tipi: 1 = nakit, 2 = kredi kartı. */
  codPaymentType: 1 | 2;
};

/** Navlungo carrier_id → bizim taşıyıcı sözlüğümüz. Listede olmayan "other" olur. */
const CARRIER_MAP: Record<number, CarrierId> = {
  9: "surat",
  10: "hepsijet",
  13: "aras",
  14: "ptt",
  18: "yurtici",
};

/** Kapıda ödeme yasal üst sınırları (Navlungo dokümanı). */
const COD_LIMIT: Record<1 | 2, number> = { 1: 7000, 2: 29999 };

/** Token süresi 8 saat; yenilemeyi erken yap. */
const TOKEN_TTL_MS = 7.5 * 60 * 60 * 1000;

/**
 * Navlungo status_code → taşıyıcı durumu. Yalnız kesinleşmiş sonuçlar ayrı tutulur:
 * 7 "İade Edilecek" henüz iade DEĞİL, yolda sayılır.
 */
export function mapNavlungoStatus(code: number | null | undefined): ShipmentStatus {
  switch (code) {
    case 2: return "DELIVERED";
    case 9: case 21: return "RETURNED";
    case 10: return "CANCELLED";
    case 1: case 3: case 4: case 5: case 6: case 7:
    case 14: case 16: case 17: case 18: case 19: case 20:
      return "IN_TRANSIT";
    default: return "UNKNOWN";
  }
}

/** "05551112233" / "+90 555 111 22 33" → "+90 555 111 22 33" (Navlungo'nun beklediği biçim). */
export function formatNavlungoPhone(raw: string): string | null {
  const d = normalizePhone(raw);
  if (!/^5\d{9}$/.test(d)) return null;
  return `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

/** İstek gövdesini kurar. SAF — testte doğrudan doğrulanır. */
export function buildNavlungoPost(req: ShipmentRequest, cfg: NavlungoConfig) {
  const phone = formatNavlungoPhone(req.receiver.phone);
  if (!phone) {
    throw new CarrierError("VALIDATION", `Alıcı telefonu cep numarası değil: "${req.receiver.phone}"`);
  }
  if (req.cod && req.cod.amount > COD_LIMIT[cfg.codPaymentType]) {
    throw new CarrierError(
      "VALIDATION",
      `Kapıda ödeme tutarı ${req.cod.amount} ₺, sınır ${COD_LIMIT[cfg.codPaymentType]} ₺`,
    );
  }

  return {
    platform: "AnıBaskı",
    posts: [{
      reference_id: req.orderRef,
      carrier_id: cfg.carrierId,
      post_type: 2, // Standart teslimat
      cod_payment_type: req.cod ? cfg.codPaymentType : "",
      sender: { addressId: cfg.senderAddressId },
      recipient: {
        name: req.receiver.name,
        phone,
        address: req.receiver.address,
        country: "tr",
        city: req.receiver.cityName,
        district: req.receiver.townName,
      },
      post: {
        desi: req.parcel.desi,
        package_count: req.parcel.pieceCount,
        ...(req.cod ? { price: req.cod.amount } : {}),
        note: req.description,
      },
    }],
  };
}

type Fetch = typeof fetch;
type Json = Record<string, unknown>;

/** Navlungo hata gövdesini okunur tek satıra indirger ({error: "…"} ya da {error: {alan: ["…"]}}). */
function errorText(body: Json | null, status: number): string {
  const err = body?.error;
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    return Object.entries(err as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
      .join(" · ");
  }
  return (body?.message as string) || `HTTP ${status}`;
}

export function createNavlungoProvider(cfg: NavlungoConfig, fetchImpl: Fetch = fetch): CarrierProvider {
  let token: { value: string; expiresAt: number } | null = null;

  async function login(): Promise<string> {
    const res = await fetchImpl(`${cfg.apiUrl}/auth/api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username: cfg.username, password: cfg.password }),
    });
    const body = (await res.json().catch(() => null)) as Json | null;
    const value = (body?.data as Json | undefined)?.access_token;
    if (!res.ok || typeof value !== "string") {
      throw new CarrierError("CONFIG", `Navlungo oturumu açılamadı: ${errorText(body, res.status)}`);
    }
    token = { value, expiresAt: Date.now() + TOKEN_TTL_MS };
    return value;
  }

  async function call(method: "GET" | "POST", path: string, payload?: unknown): Promise<Json> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const bearer = token && token.expiresAt > Date.now() ? token.value : await login();
      const res = await fetchImpl(`${cfg.apiUrl}/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${bearer}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-localization": "tr",
        },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      if (res.status === 401 && attempt === 0) { token = null; continue; }

      const body = (await res.json().catch(() => null)) as Json | null;
      if (!res.ok || body?.status === false) {
        throw new CarrierError("CARRIER", `Navlungo ${path}: ${errorText(body, res.status)}`);
      }
      return body ?? {};
    }
    throw new CarrierError("CARRIER", `Navlungo ${path}: yetki reddedildi`);
  }

  return {
    id: CARRIER_MAP[cfg.carrierId] ?? "other",

    async createShipment(req: ShipmentRequest): Promise<Shipment> {
      const body = await call("POST", "post/create", buildNavlungoPost(req, cfg));
      // Yanıt `data` altında dizi ya da tek nesne olabilir; dokümandaki örnek tek gönderi.
      const raw = body.data ?? body;
      const d = (Array.isArray(raw) ? raw[0] : raw) as Json | undefined;
      const postNumber = d?.post_number;
      if (typeof postNumber !== "string" || !postNumber) {
        throw new CarrierError("CARRIER", "Navlungo gönderi numarası dönmedi");
      }
      return {
        carrier: CARRIER_MAP[cfg.carrierId] ?? "other",
        shipmentId: postNumber,
        trackingCode: postNumber,
        labelUrl: (d?.barcode_url as string) || null,
        trackingUrl: (d?.tracking_url as string) || null,
      };
    },

    async getStatus(shipmentId: string): Promise<ShipmentStatus> {
      const body = await call("GET", `post/check/${encodeURIComponent(shipmentId)}`);
      const status = ((body.data as Json | undefined)?.status as Json | undefined)?.status_code;
      return mapNavlungoStatus(typeof status === "number" ? status : Number(status));
    },
  };
}

/** Ortam değişkenlerinden yapılandırma; eksikse CONFIG hatası (sessiz varsayılan YOK —
 *  canlıda yanlışlıkla test API'sine gönderi açılmasın diye apiUrl de zorunlu). */
export function navlungoConfigFromEnv(env: NodeJS.ProcessEnv = process.env): NavlungoConfig {
  const need = (key: string) => {
    const v = env[key]?.trim();
    if (!v) throw new CarrierError("CONFIG", `${key} tanımlı değil`);
    return v;
  };
  const senderAddressId = Number(need("NAVLUNGO_SENDER_ADDRESS_ID"));
  if (!Number.isInteger(senderAddressId)) {
    throw new CarrierError("CONFIG", "NAVLUNGO_SENDER_ADDRESS_ID sayı olmalı");
  }
  const carrierId = Number(env.NAVLUNGO_CARRIER_ID?.trim() || 13);
  const cod = env.NAVLUNGO_COD_PAYMENT_TYPE?.trim() === "2" ? 2 : 1;

  return {
    apiUrl: need("NAVLUNGO_API_URL").replace(/\/+$/, ""),
    username: need("NAVLUNGO_USERNAME"),
    password: need("NAVLUNGO_PASSWORD"),
    senderAddressId,
    carrierId,
    codPaymentType: cod,
  };
}
