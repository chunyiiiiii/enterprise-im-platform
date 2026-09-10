import request from "supertest"
import { describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"

describe("service foundation", () => {
  it("returns health, version, database state and requestId", async () => {
    const response = await request(createApp()).get("/api/v1/health").expect(200)

    expect(response.headers["x-request-id"]).toMatch(/^req_[0-9a-f-]+$/)
    expect(response.body).toEqual({
      data: {
        status: "ok",
        version: "0.1.0",
        database: { status: "ok" },
      },
      meta: { requestId: response.headers["x-request-id"] },
    })
  })

  it("returns the unified error envelope for an unknown route", async () => {
    const response = await request(createApp()).get("/api/v1/missing").expect(404)

    expect(response.body).toEqual({
      error: {
        code: "RESOURCE_NOT_FOUND",
        message: "接口不存在",
        requestId: response.headers["x-request-id"],
        details: null,
      },
    })
  })

  it("keeps a valid client requestId across headers and body", async () => {
    const requestId = "req_client-12345678"
    const response = await request(createApp())
      .get("/api/v1/health")
      .set("X-Request-Id", requestId)
      .expect(200)

    expect(response.headers["x-request-id"]).toBe(requestId)
    expect(response.body.meta.requestId).toBe(requestId)
  })

  it("turns malformed JSON into a request-scoped validation error", async () => {
    const response = await request(createApp())
      .post("/api/v1/health")
      .set("Content-Type", "application/json")
      .send('{"broken"')
      .expect(400)

    expect(response.body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "请求体不是有效的 JSON",
        requestId: response.headers["x-request-id"],
        details: null,
      },
    })
  })
})
