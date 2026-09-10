import type { Response } from "express"
import type { ApiSuccess } from "../../../shared/contracts.js"
import { getRequestId } from "../middleware/request-id.js"

export function sendSuccess<T>(response: Response, data: T, status = 200) {
  const body: ApiSuccess<T> = {
    data,
    meta: { requestId: getRequestId(response) },
  }

  return response.status(status).json(body)
}
