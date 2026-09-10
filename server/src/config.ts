import { z } from "zod"

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3_000),
  APP_VERSION: z.string().min(1).default("0.1.0"),
  DATABASE_URL: z.string().min(1).default("file:./dev.db"),
  JWT_ACCESS_SECRET: z.string().min(32).default("local-development-access-secret-32-characters"),
  JWT_REFRESH_SECRET: z.string().min(32).default("local-development-refresh-secret-32-characters"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(7),
  VERIFICATION_CODE_TTL_SECONDS: z.coerce.number().int().min(60).default(300),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://127.0.0.1:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim()).filter(Boolean)),
})

const environment = environmentSchema.parse(process.env)

export const config = {
  nodeEnv: environment.NODE_ENV,
  host: environment.HOST,
  port: environment.PORT,
  appVersion: environment.APP_VERSION,
  databaseUrl: environment.DATABASE_URL,
  jwtAccessSecret: environment.JWT_ACCESS_SECRET,
  jwtRefreshSecret: environment.JWT_REFRESH_SECRET,
  accessTokenTtlSeconds: environment.ACCESS_TOKEN_TTL_SECONDS,
  refreshTokenTtlDays: environment.REFRESH_TOKEN_TTL_DAYS,
  verificationCodeTtlSeconds: environment.VERIFICATION_CODE_TTL_SECONDS,
  corsOrigins: environment.CORS_ORIGINS,
  isProduction: environment.NODE_ENV === "production",
} as const
