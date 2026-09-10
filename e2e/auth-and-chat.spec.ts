import { expect, test } from "@playwright/test"

test("用户登录后可查看组织、联系人并发送单聊消息", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("im.deviceId", "device-alice-web"))
  await page.goto("/auth/login")
  await page.getByLabel("账号").fill("user@im.local")
  await page.getByRole("textbox", { name: "密码" }).fill("User123!")
  await page.getByRole("checkbox").click()
  await page.getByRole("button", { name: "登录", exact: true }).click()
  await expect(page).toHaveURL(/\/chat$/)

  await page.goto("/contact")
  await expect(page.getByRole("tab", { name: "组织架构" })).toBeVisible()
  await expect(page.getByText("示例科技有限公司", { exact: true }).first()).toBeVisible()
  await page.getByRole("tab", { name: "联系人" }).click()
  await page.getByRole("button", { name: /陈宇/ }).click()
  await page.getByRole("button", { name: "发消息" }).click()

  const message = `E2E 回归消息 ${Date.now()}`
  const composer = page.getByPlaceholder("发送消息...")
  await composer.fill(message)
  await composer.press("Enter")
  await expect(page.locator("section").getByText(message, { exact: true })).toBeVisible()
})
