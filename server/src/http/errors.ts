import { AppError, type ApiErrorCode } from "../../../shared/errors.js"

export function badRequest(message: string, details?: unknown) {
  return new AppError({ code: "VALIDATION_ERROR", message, status: 400, details })
}

export function unauthorized(message = "请先登录") {
  return new AppError({ code: "AUTH_REQUIRED", message, status: 401 })
}

export function forbidden(message = "没有操作权限", details?: unknown) {
  return new AppError({ code: "PERMISSION_DENIED", message, status: 403, details })
}

export function notFound(message = "资源不存在") {
  return new AppError({ code: "RESOURCE_NOT_FOUND", message, status: 404 })
}

export function conflict(message: string, details?: unknown) {
  return new AppError({ code: "STATE_CONFLICT", message, status: 409, details })
}

export function createHttpError(options: {
  code: ApiErrorCode
  message: string
  status: number
  details?: unknown
}) {
  return new AppError(options)
}

export { AppError }
