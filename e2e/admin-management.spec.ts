import { expect, test } from "@playwright/test"

test("超级管理员可访问组织、群聊和审计页面", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("im.deviceId", "device-admin-web"))
  await page.goto("/admin/login")
  await page.getByLabel("管理员账号").fill("superadmin@im.local")
  await page.getByLabel("密码").fill("Admin123!")
  // 首次 E2E 运行观察到 db:reset 与 dev server 启动存在瞬时竞争，
  // vite 代理可能短暂返回 ECONNREFUSED，这里重试登录直到成功进入后台。
  await expect(async () => {
    await page.getByRole("button", { name: "进入管理后台" }).click()
    await expect(page).toHaveURL(/\/admin$/)
  }).toPass({ timeout: 30_000 })

  await page.goto("/admin/organization")
  await expect(page.getByRole("heading", { name: "企业与组织管理" })).toBeVisible()
  await expect(page.getByText("林晓", { exact: true }).first()).toBeVisible()

  await page.goto("/admin/groups")
  await expect(page.getByRole("heading", { name: "群聊高级管理" })).toBeVisible()
  await expect(page.getByText("产品研发协作群", { exact: true })).toBeVisible()

  await page.goto("/admin/audit")
  await expect(page.getByRole("heading", { name: "后台审计日志" })).toBeVisible()
  await expect(page.getByPlaceholder("操作者姓名或账号")).toBeVisible()
})
