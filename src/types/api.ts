export type * from "@shared/contracts"
export type * from "@shared/events"
export { API_ERROR_CODES, AppError, isApiErrorResponse } from "@shared/errors"

export type RequestStatus = "idle" | "loading" | "success" | "error"

export interface AsyncState<T> {
  status: RequestStatus
  data: T | null
  error: string | null
}
