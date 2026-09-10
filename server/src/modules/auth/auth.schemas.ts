import { z } from "zod"

export const passwordLoginSchema = z.object({
  account: z.string().trim().min(1, "请输入账号").max(128),
  password: z.string().min(8, "密码至少需要 8 位").max(128),
})

export const verificationCodeRequestSchema = z.object({
  phone: z.string().trim().regex(/^1\d{10}$/, "请输入正确的手机号"),
  purpose: z.enum(["login", "bind_phone", "reset_password"]),
})

export const verificationCodeLoginSchema = z.object({
  phone: z.string().trim().regex(/^1\d{10}$/, "请输入正确的手机号"),
  verificationCode: z.string().trim().regex(/^\d{6}$/, "验证码必须是 6 位数字"),
})

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(32, "刷新令牌不正确"),
})
