import type { ApiErrorPayload, ApiSuccess, AuthTokenPairDTO } from "@shared/contracts"
import { isApiErrorResponse } from "@shared/errors"

export const ACCESS_TOKEN_KEY = "im.accessToken"
export const REFRESH_TOKEN_KEY = "im.refreshToken"
export const AUTH_STORE_KEY = "auth-storage"

export interface TokenStorage {
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  setTokens: (tokens: AuthTokenPairDTO) => void
  clear: () => void
}

export interface HttpClientOptions {
  baseUrl?: string
  fetcher?: typeof fetch
  tokenStorage?: TokenStorage
  onUnauthorized?: () => void
}

export type QueryValue = string | number | boolean | null | undefined

export interface HttpRequestOptions extends Omit<RequestInit, "body" | "method"> {
  body?: unknown
  query?: Record<string, QueryValue | QueryValue[]>
}

export class HttpError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId: string | null
  readonly details: unknown | null

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message)
    this.name = "HttpError"
    this.status = status
    this.code = payload.code
    this.requestId = payload.requestId || null
    this.details = payload.details
  }
}

function getBrowserStorage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage
}

export const browserTokenStorage: TokenStorage = {
  getAccessToken: () => getBrowserStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null,
  getRefreshToken: () => getBrowserStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null,
  setTokens: (tokens) => {
    const storage = getBrowserStorage()
    storage?.setItem(ACCESS_TOKEN_KEY, tokens.accessToken)
    storage?.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
  },
  clear: () => {
    const storage = getBrowserStorage()
    storage?.removeItem(ACCESS_TOKEN_KEY)
    storage?.removeItem(REFRESH_TOKEN_KEY)
    storage?.removeItem(AUTH_STORE_KEY)
  },
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, QueryValue | QueryValue[]>,
) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  const url = `${baseUrl.replace(/\/$/, "")}${normalizedPath}`

  if (!query) {
    return url
  }

  const search = new URLSearchParams()
  Object.entries(query).forEach(([key, rawValue]) => {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue]
    values.forEach((value) => {
      if (value !== undefined && value !== null) {
        search.append(key, String(value))
      }
    })
  })

  const queryString = search.toString()
  return queryString ? `${url}?${queryString}` : url
}

async function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined
  }

  const contentType = response.headers.get("Content-Type") ?? ""
  if (contentType.includes("application/json")) {
    return response.json()
  }

  const text = await response.text()
  return text || undefined
}

export class HttpClient {
  private readonly baseUrl: string
  private readonly fetcher: typeof fetch
  private readonly tokenStorage: TokenStorage
  private readonly onUnauthorized?: () => void

  constructor(options: HttpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "/api/v1"
    this.fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis)
    this.tokenStorage = options.tokenStorage ?? browserTokenStorage
    this.onUnauthorized = options.onUnauthorized
  }

  getAccessToken() {
    return this.tokenStorage.getAccessToken()
  }

  getRefreshToken() {
    return this.tokenStorage.getRefreshToken()
  }

  setTokens(tokens: AuthTokenPairDTO) {
    this.tokenStorage.setTokens(tokens)
  }

  clearSession() {
    this.tokenStorage.clear()
  }

  async request<T>(method: string, path: string, options: HttpRequestOptions = {}): Promise<T> {
    const { body, query, headers: inputHeaders, ...requestInit } = options
    const headers = new Headers(inputHeaders)
    headers.set("Accept", "application/json")

    const token = this.tokenStorage.getAccessToken()
    if (token) {
      headers.set("Authorization", `Bearer ${token}`)
    }

    let requestBody: BodyInit | undefined
    if (body instanceof FormData || body instanceof Blob || typeof body === "string") {
      requestBody = body
    } else if (body !== undefined) {
      headers.set("Content-Type", "application/json")
      requestBody = JSON.stringify(body)
    }

    const response = await this.fetcher(buildUrl(this.baseUrl, path, query), {
      ...requestInit,
      method,
      headers,
      body: requestBody,
    })
    const responseBody = await readResponseBody(response)

    if (!response.ok) {
      if (response.status === 401) {
        this.tokenStorage.clear()
        this.onUnauthorized?.()
      }

      const payload: ApiErrorPayload = isApiErrorResponse(responseBody)
        ? responseBody.error
        : {
            code: `HTTP_${response.status}`,
            message:
              typeof responseBody === "string" && responseBody
                ? responseBody
                : response.statusText || "请求失败",
            requestId: response.headers.get("X-Request-Id") ?? "",
            details: null,
          }
      throw new HttpError(response.status, payload)
    }

    if (
      typeof responseBody === "object" &&
      responseBody !== null &&
      "data" in responseBody
    ) {
      return (responseBody as ApiSuccess<T>).data
    }

    return responseBody as T
  }

  get<T>(path: string, options?: Omit<HttpRequestOptions, "body">) {
    return this.request<T>("GET", path, options)
  }

  post<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, "body">) {
    return this.request<T>("POST", path, { ...options, body })
  }

  put<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, "body">) {
    return this.request<T>("PUT", path, { ...options, body })
  }

  patch<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, "body">) {
    return this.request<T>("PATCH", path, { ...options, body })
  }

  delete<T>(path: string, options?: HttpRequestOptions) {
    return this.request<T>("DELETE", path, options)
  }
}

export function createHttpClient(options: HttpClientOptions = {}) {
  return new HttpClient(options)
}

export const httpClient = createHttpClient({
  onUnauthorized: () => {
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
      window.dispatchEvent(new Event("im:unauthorized"))
    }
  },
})
