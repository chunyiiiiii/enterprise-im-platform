import type {
  AuthCapabilitiesDTO,
  CurrentSessionDTO,
  LoginResponseDTO,
  PasswordLoginRequest,
  SmsLoginRequest,
  VerificationCodeRequest,
  VerificationCodeResponse,
} from "@shared/contracts"
import { httpClient } from "./http"

const DEVICE_ID_KEY = "im.deviceId"

function getDeviceId() {
  if (typeof window === "undefined") return "server-render"
  const existing = window.localStorage.getItem(DEVICE_ID_KEY)
  if (existing) return existing
  const deviceId = globalThis.crypto?.randomUUID?.() ?? `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
  window.localStorage.setItem(DEVICE_ID_KEY, deviceId)
  return deviceId
}

async function finishLogin(path: string, payload: PasswordLoginRequest | SmsLoginRequest) {
  const result = await httpClient.post<LoginResponseDTO>(path, payload, {
    headers: { "X-Device-Id": getDeviceId() },
  })
  httpClient.setTokens(result.tokens)
  return result
}

export const authApi = {
  requestVerificationCode(payload: VerificationCodeRequest) {
    return httpClient.post<VerificationCodeResponse>("/auth/code/request", payload)
  },

  loginWithPassword(payload: PasswordLoginRequest) {
    return finishLogin("/auth/login/password", payload)
  },

  loginWithSms(payload: SmsLoginRequest) {
    return finishLogin("/auth/login/code", payload)
  },

  async refresh() {
    const refreshToken = httpClient.getRefreshToken()
    const result = await httpClient.post<LoginResponseDTO>("/auth/refresh", { refreshToken }, {
      headers: { "X-Device-Id": getDeviceId() },
    })
    httpClient.setTokens(result.tokens)
    return result
  },

  async logout() {
    const refreshToken = httpClient.getRefreshToken()
    try {
      if (refreshToken) {
        await httpClient.post<void>("/auth/logout", { refreshToken })
      }
    } finally {
      httpClient.clearSession()
    }
  },

  getCurrentSession() {
    return httpClient.get<CurrentSessionDTO>("/auth/me")
  },

  getCapabilities() {
    return httpClient.get<AuthCapabilitiesDTO>("/auth/capabilities")
  },
}
