import type { ErrorRequestHandler, RequestHandler } from "express"
import { ZodError } from "zod"
import type { ApiErrorPayload, ApiErrorResponse } from "../../../shared/contracts.js"
import { AppError, badRequest, notFound } from "../http/errors.js"
import { getRequestId } from "./request-id.js"

function normalizeError(error: unknown) {
  if (error instanceof AppError) {
    return error
  }

  if (error instanceof ZodError) {
    return badRequest("请求参数不正确", error.issues)
  }

  if (error instanceof SyntaxError && "body" in error) {
    return badRequest("请求体不是有效的 JSON")
  }

  return new AppError({
    code: "INTERNAL_ERROR",
    message: "服务器内部错误",
    status: 500,
  })
}

export const routeNotFoundHandler: RequestHandler = (_request, _response, next) => {
  next(notFound("接口不存在"))
}

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  void _next
  const normalized = normalizeError(error)
  const requestId = getRequestId(response)
  const payload: ApiErrorPayload = normalized.toPayload(requestId)
  const body: ApiErrorResponse = { error: payload }

  if (normalized.status >= 500) {
    console.error("Unhandled request error", {
      requestId,
      method: request.method,
      path: request.path,
      errorName: error instanceof Error ? error.name : "UnknownError",
    })
  }

  response.status(normalized.status).json(body)
}
