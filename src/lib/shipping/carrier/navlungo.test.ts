import { describe, it, expect, vi } from "vitest";
import {
  buildNavlungoPost, createNavlungoProvider, formatNavlungoPhone,
  mapNavlungoStatus, navlungoConfigFromEnv, type NavlungoConfig,
} from "./navlungo";
import type { ShipmentRequest } from "./types";

const cfg: NavlungoConfig = {
  apiUrl: "https://api.test/v2.1",
  username: "u", password: "p",
  senderAddressId: 42, carrierId: 13, codPaymentType: 1,
};

const req: ShipmentRequest = {
  orderRef: "ord-1",
  receiver: {
    name: "Ayşe Yılmaz", phone: "0555 111 22 33", address: "Atatürk Mah. 1. Sk. No:3",
    cityCode: "06", cityName: "Ankara", townName: "Çankaya",
  },
  parcel: { desi: 1.5, pieceCount: 1 },
  cod: null,
  description: "AnıBaskı sipariş #ORD1",
};

/** Sıralı yanıt veren sahte fetch; çağrıları kaydeder. */
function fakeFetch(...responses: { status?: number; body: unknown }[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = responses.shift();
    if (!r) throw new Error("beklenmeyen istek: " + url);
    const status = r.status ?? 200;
    return { ok: status >= 200 && status < 300, status, json: async () => r.body } as Response;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const LOGIN = { body: { status: true, data: { access_token: "tok-1" } } };
const CREATED = {
  status: 201,
  body: {
    status: true,
    data: {
      post_number: "MFYS29970", reference_id: "ord-1",
      tracking_url: "https://domestic-track.navlungo.com/check/MFYS29970",
      barcode_url: "https://barcode.test/MFYS29970.pdf",
    },
  },
};

describe("formatNavlungoPhone", () => {
  it("farklı yazımları +90 5xx xxx xx xx biçimine çevirir", () => {
    expect(formatNavlungoPhone("05551112233")).toBe("+90 555 111 22 33");
    expect(formatNavlungoPhone("+90 (555) 111-22-33")).toBe("+90 555 111 22 33");
  });
  it("cep olmayan numarada null döner", () => {
    expect(formatNavlungoPhone("0312 111 22 33")).toBeNull();
    expect(formatNavlungoPhone("123")).toBeNull();
  });
});

describe("mapNavlungoStatus", () => {
  it("kesin sonuçları ayırır", () => {
    expect(mapNavlungoStatus(2)).toBe("DELIVERED");
    expect(mapNavlungoStatus(9)).toBe("RETURNED");
    expect(mapNavlungoStatus(21)).toBe("RETURNED");
    expect(mapNavlungoStatus(10)).toBe("CANCELLED");
  });
  it("'İade Edilecek' (7) henüz iade değildir", () => {
    expect(mapNavlungoStatus(7)).toBe("IN_TRANSIT");
  });
  it("bilinmeyen kod UNKNOWN olur", () => {
    expect(mapNavlungoStatus(99)).toBe("UNKNOWN");
    expect(mapNavlungoStatus(undefined)).toBe("UNKNOWN");
  });
});

describe("buildNavlungoPost", () => {
  it("peşin siparişte kapıda ödeme alanlarını boş bırakır", () => {
    const post = buildNavlungoPost(req, cfg).posts[0];
    expect(post).toMatchObject({
      reference_id: "ord-1", carrier_id: 13, post_type: 2, cod_payment_type: "",
      sender: { addressId: 42 },
      recipient: { phone: "+90 555 111 22 33", city: "Ankara", district: "Çankaya", country: "tr" },
      post: { desi: 1.5, package_count: 1 },
    });
    expect(post.post).not.toHaveProperty("price");
  });

  it("kapıda ödemede tipi ve tutarı yollar", () => {
    const post = buildNavlungoPost({ ...req, cod: { amount: 450 } }, cfg).posts[0];
    expect(post.cod_payment_type).toBe(1);
    expect(post.post).toMatchObject({ price: 450 });
  });

  it("nakit sınırını aşan kapıda ödemeyi reddeder", () => {
    expect(() => buildNavlungoPost({ ...req, cod: { amount: 7500 } }, cfg)).toThrow(/sınır 7000/);
  });

  it("kart tipinde daha yüksek sınır geçerlidir", () => {
    expect(() => buildNavlungoPost({ ...req, cod: { amount: 7500 } }, { ...cfg, codPaymentType: 2 })).not.toThrow();
  });

  it("cep olmayan telefonu VALIDATION ile reddeder", () => {
    expect(() => buildNavlungoPost({ ...req, receiver: { ...req.receiver, phone: "03121112233" } }, cfg))
      .toThrow(expect.objectContaining({ code: "VALIDATION" }));
  });
});

describe("createNavlungoProvider", () => {
  it("oturum açar, gönderiyi oluşturur ve Navlungo kimliklerini döner", async () => {
    const { fn, calls } = fakeFetch(LOGIN, CREATED);
    const shipment = await createNavlungoProvider(cfg, fn).createShipment(req);

    expect(calls[0].url).toBe("https://api.test/v2.1/auth/api");
    expect(calls[1].url).toBe("https://api.test/v2.1/post/create");
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe("Bearer tok-1");
    expect(shipment).toEqual({
      carrier: "aras",
      shipmentId: "MFYS29970",
      trackingCode: "MFYS29970",
      labelUrl: "https://barcode.test/MFYS29970.pdf",
      trackingUrl: "https://domestic-track.navlungo.com/check/MFYS29970",
    });
  });

  it("token'ı ikinci istekte yeniden kullanır", async () => {
    const status = { body: { status: true, data: { status: { status_code: 2 } } } };
    const { fn, calls } = fakeFetch(LOGIN, status, status);
    const p = createNavlungoProvider(cfg, fn);
    await p.getStatus("MFYS29970");
    await p.getStatus("MFYS29970");
    expect(calls.filter(c => c.url.endsWith("/auth/api"))).toHaveLength(1);
  });

  it("401 gelince token'ı yenileyip bir kez tekrar dener", async () => {
    const { fn, calls } = fakeFetch(
      LOGIN,
      { status: 401, body: { status: false, error: "Bu kaynağa erişim yetkiniz yoktur." } },
      { body: { status: true, data: { access_token: "tok-2" } } },
      { body: { status: true, data: { status: { status_code: 2 } } } },
    );
    expect(await createNavlungoProvider(cfg, fn).getStatus("X1")).toBe("DELIVERED");
    expect((calls[3].init.headers as Record<string, string>).Authorization).toBe("Bearer tok-2");
  });

  it("hatalı kimlikte CONFIG hatası verir", async () => {
    const { fn } = fakeFetch({
      status: 422,
      body: { status: false, message: "Doğrulama Hatası", error: { username: ["Geçersiz kullanıcı bilgileri."] } },
    });
    await expect(createNavlungoProvider(cfg, fn).createShipment(req))
      .rejects.toMatchObject({ code: "CONFIG", message: expect.stringContaining("Geçersiz kullanıcı") });
  });

  it("doğrulama hatasını alan adıyla birlikte CARRIER olarak iletir", async () => {
    const { fn } = fakeFetch(LOGIN, {
      status: 422,
      body: { status: false, error: { "posts.0.reference_id": ["Bu referans zaten kullanılmış."] } },
    });
    await expect(createNavlungoProvider(cfg, fn).createShipment(req))
      .rejects.toMatchObject({ code: "CARRIER", message: expect.stringContaining("posts.0.reference_id") });
  });

  it("gönderi numarası dönmezse hata verir", async () => {
    const { fn } = fakeFetch(LOGIN, { status: 201, body: { status: true, data: {} } });
    await expect(createNavlungoProvider(cfg, fn).createShipment(req)).rejects.toThrow(/gönderi numarası/);
  });

  it("listede olmayan taşıyıcıyı 'other' olarak işaretler", () => {
    expect(createNavlungoProvider({ ...cfg, carrierId: 10 }, vi.fn() as never).id).toBe("other");
  });
});

describe("navlungoConfigFromEnv", () => {
  const env = {
    NAVLUNGO_API_URL: "https://api.test/v2.1/",
    NAVLUNGO_USERNAME: "u", NAVLUNGO_PASSWORD: "p",
    NAVLUNGO_SENDER_ADDRESS_ID: "42",
  };

  it("varsayılanlar: Aras (13) ve nakit; sondaki / atılır", () => {
    expect(navlungoConfigFromEnv(env as never)).toEqual({
      apiUrl: "https://api.test/v2.1", username: "u", password: "p",
      senderAddressId: 42, carrierId: 13, codPaymentType: 1,
    });
  });

  it("API adresi eksikse sessizce varsayılana düşmez", () => {
    expect(() => navlungoConfigFromEnv({ ...env, NAVLUNGO_API_URL: "" } as never))
      .toThrow(expect.objectContaining({ code: "CONFIG" }));
  });
});
