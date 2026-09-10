import type { ApiErrorPayload, ApiErrorResponse } from "./contracts.js"

export const API_ERROR_CODES = [
  "VALIDATION_ERROR",
  "AUTH_REQUIRED",
  "AUTH_INVALID_CREDENTIALS",
  "AUTH_TOKEN_EXPIRED",
  "PERMISSION_DENIED",
  "RESOURCE_NOT_FOUND",
  "STATE_CONFLICT",
  "FILE_TOO_LARGE",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "MESSAGE_NOT_FOUND",
  "CONVERSATION_NOT_FOUND",
  "GROUP_NOT_FOUND",
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

export class AppError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly details: unknown | null

  constructor(options: {
    code: ApiErrorCode
    message: string
    status: number
    details?: unknown | null
  }) {
    super(options.message)
    this.name = "AppError"
    this.code = options.code
    this.status = options.status
    this.details = options.details ?? null
  }

  toPayload(requestId: string): ApiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      requestId,
      details: this.details,
    }
  }
}

export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false
  }

  const error = value.error
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    "message" in error &&
    typeof error.message === "string" &&
    "requestId" in error &&
    typeof error.requestId === "string"
  )
}
