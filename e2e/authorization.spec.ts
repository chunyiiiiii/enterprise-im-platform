import { expect, test } from "@playwright/test"

test("普通用户和非成员不能访问后台或他人会话", async ({ request }) => {
  const userLogin = await request.post("/api/v1/auth/login/password", {
    headers: { "X-Device-Id": "device-alice-web" },
    data: { account: "user@im.local", password: "User123!" },
  })
  expect(userLogin.ok()).toBeTruthy()
  const userSession = await userLogin.json()
  const userToken = userSession.data.tokens.accessToken as string
  const userHeaders = { Authorization: `Bearer ${userToken}` }

  const forbiddenAdmin = await request.get("/api/v1/admin/dashboard", { headers: userHeaders })
  expect(forbiddenAdmin.status()).toBe(403)

  const outsiderLogin = await request.post("/api/v1/auth/login/password", {
    headers: { "X-Device-Id": "e2e-outsider-device" },
    data: { account: "assistant-bot", password: "User123!" },
  })
  expect(outsiderLogin.ok()).toBeTruthy()
  const outsiderSession = await outsiderLogin.json()
  const outsiderToken = outsiderSession.data.tokens.accessToken as string
  const outsiderConversation = await request.get("/api/v1/conversations/conversation-alice-bob", {
    headers: { Authorization: `Bearer ${outsiderToken}` },
  })
  expect([403, 404]).toContain(outsiderConversation.status())
})
