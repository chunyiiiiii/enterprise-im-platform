import { describe, expect, it, vi } from "vitest"
import {
  ACCESS_TOKEN_KEY,
  AUTH_STORE_KEY,
  createHttpClient,
  HttpError,
  REFRESH_TOKEN_KEY,
  type TokenStorage,
} from "./http"

function createTokenStorage(accessToken: string | null = null) {
  const storage: TokenStorage = {
    getAccessToken: vi.fn(() => accessToken),
    getRefreshToken: vi.fn(() => null),
    setTokens: vi.fn(),
    clear: vi.fn(),
  }

  return storage
}

function createLocalStorage(): Storage {
  const values = new Map<string, string>()

  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  }
}

describe("HTTP client", () => {
  it("adds the access token and unwraps a successful response", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { id: "user-1" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    const client = createHttpClient({
      fetcher,
      tokenStorage: createTokenStorage("access-token"),
    })

    await expect(client.get<{ id: string }>("/users/me")).resolves.toEqual({ id: "user-1" })

    expect(fetcher).toHaveBeenCalledOnce()
    const [url, init] = fetcher.mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(url).toBe("/api/v1/users/me")
    expect(init?.method).toBe("GET")
    expect(headers.get("Authorization")).toBe("Bearer access-token")
    expect(headers.get("Accept")).toBe("application/json")
  })

  it("maps the unified error payload to HttpError", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "PERMISSION_DENIED",
            message: "没有查看权限",
            requestId: "req-test",
            details: { permission: "message:audit" },
          },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      ),
    )
    const client = createHttpClient({ fetcher, tokenStorage: createTokenStorage() })

    const request = client.get("/admin/messages")

    await expect(request).rejects.toBeInstanceOf(HttpError)
    await expect(request).rejects.toMatchObject({
      status: 403,
      code: "PERMISSION_DENIED",
      message: "没有查看权限",
      requestId: "req-test",
      details: { permission: "message:audit" },
    })
  })

  it("clears the login session when the server returns 401", async () => {
    const localStorage = createLocalStorage()
    localStorage.setItem(ACCESS_TOKEN_KEY, "expired-token")
    localStorage.setItem(REFRESH_TOKEN_KEY, "refresh-token")
    localStorage.setItem(AUTH_STORE_KEY, "persisted-auth-state")
    vi.stubGlobal("window", { localStorage })
    const onUnauthorized = vi.fn()
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "AUTH_TOKEN_EXPIRED",
            message: "登录状态已失效",
            requestId: "req-expired",
            details: null,
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    )
    const client = createHttpClient({ fetcher, onUnauthorized })

    try {
      await expect(client.get("/conversations")).rejects.toMatchObject({ status: 401 })
      expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
      expect(localStorage.getItem(AUTH_STORE_KEY)).toBeNull()
      expect(onUnauthorized).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
