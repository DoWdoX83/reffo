import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";

function mockFetch(status: number, body: unknown) {
  return vi.fn(
    async () => new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}

describe("createApiClient", () => {
  it("prefixes /v1, serializes query and forwards the bearer token", async () => {
    const fetchMock = mockFetch(200, { data: { ok: true }, meta: {} });
    const api = createApiClient({
      baseUrl: "https://api.test/",
      fetch: fetchMock,
      getAccessToken: async () => "tok",
    });
    const result = await api.get<{ data: { ok: boolean } }>("organizations", {
      query: { page: 2, q: "", s: undefined },
    });

    expect(result.data.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.test/v1/organizations?page=2");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("sends JSON bodies and idempotency keys", async () => {
    const fetchMock = mockFetch(201, { data: {}, meta: {} });
    const api = createApiClient({ baseUrl: "/bff", fetch: fetchMock });
    await api.post("organizations", { body: { name: "Acme" }, idempotencyKey: "k-1" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/bff/v1/organizations");
    expect(init.body).toBe('{"name":"Acme"}');
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("k-1");
  });

  it("throws typed ApiError with field errors", async () => {
    const api = createApiClient({
      baseUrl: "/bff",
      fetch: mockFetch(422, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalide",
          details: [{ path: "name", message: "Requis" }],
          requestId: "r1",
        },
      }),
    });
    const error = await api.post("organizations", { body: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("VALIDATION_ERROR");
    expect((error as ApiError).fieldErrors()).toEqual({ name: "Requis" });
    expect((error as ApiError).requestId).toBe("r1");
  });

  it("falls back to INTERNAL_ERROR on non-JSON failures", async () => {
    const api = createApiClient({
      baseUrl: "/bff",
      fetch: vi.fn(async () => new Response("<html>", { status: 502 })),
    });
    const error = (await api.get("me").catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect(error.code).toBe("INTERNAL_ERROR");
  });
});
