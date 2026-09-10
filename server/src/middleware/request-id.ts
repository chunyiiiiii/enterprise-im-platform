import { randomUUID } from "node:crypto"
import type { RequestHandler, Response } from "express"

export const REQUEST_ID_HEADER = "X-Request-Id"
const VALID_REQUEST_ID = /^[a-zA-Z0-9_-]{8,128}$/

export const requestIdMiddleware: RequestHandler = (request, response, next) => {
  const suppliedRequestId = request.header(REQUEST_ID_HEADER)
  const requestId =
    suppliedRequestId && VALID_REQUEST_ID.test(suppliedRequestId)
      ? suppliedRequestId
      : `req_${randomUUID()}`

  response.setHeader(REQUEST_ID_HEADER, requestId)
  next()
}

export function getRequestId(response: Response) {
  const requestId = response.getHeader(REQUEST_ID_HEADER)
  return typeof requestId === "string" ? requestId : `req_${randomUUID()}`
}
