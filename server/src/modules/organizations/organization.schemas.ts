import { z } from "zod"

const nullableId = z.string().trim().min(1).nullable().optional()

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  keyword: z.string().trim().max(100).optional(),
})

export const enterpriseUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  logoUrl: z.string().url().nullable().optional(),
  status: z.enum(["active", "disabled"]).optional(),
}).refine((value) => Object.keys(value).length > 0, "至少提供一个修改字段")

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  parentId: nullableId,
  order: z.number().int().min(0).max(1_000_000).default(0),
})

export const departmentUpdateSchema = departmentCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "至少提供一个修改字段",
)

const membershipSchema = z.object({
  departmentId: z.string().trim().min(1),
  jobTitle: z.string().trim().max(100).nullable().optional(),
  isPrimary: z.boolean().default(false),
  isDepartmentManager: z.boolean().default(false),
  canBroadcast: z.boolean().default(false),
  canViewDepartment: z.boolean().default(true),
})

const membershipsSchema = z.array(membershipSchema).min(1).max(20).superRefine((memberships, context) => {
  const departmentIds = memberships.map(({ departmentId }) => departmentId)
  if (new Set(departmentIds).size !== departmentIds.length) {
    context.addIssue({ code: "custom", message: "同一成员不能重复加入同一部门" })
  }
  if (memberships.filter(({ isPrimary }) => isPrimary).length !== 1) {
    context.addIssue({ code: "custom", message: "必须且只能设置一个主部门" })
  }
})

export const organizationUserCreateSchema = z.object({
  username: z.string().trim().min(2).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  phone: z.string().trim().regex(/^1\d{10}$/),
  email: z.string().trim().email().nullable().optional(),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100),
  employeeNumber: z.string().trim().max(50).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  jobTitle: z.string().trim().max(100).nullable().optional(),
  region: z.string().trim().max(100).nullable().optional(),
  signature: z.string().trim().max(500).nullable().optional(),
  shortNumber: z.string().trim().max(30).nullable().optional(),
  multiDeviceEnabled: z.boolean().default(true),
  maxDevices: z.number().int().min(1).max(20).default(3),
  memberships: membershipsSchema,
})

export const organizationUserUpdateSchema = organizationUserCreateSchema
  .omit({ password: true, username: true })
  .partial()
  .extend({ password: z.string().min(8).max(128).optional(), memberships: membershipsSchema.optional() })
  .refine((value) => Object.keys(value).length > 0, "至少提供一个修改字段")

export const userStatusUpdateSchema = z.object({
  status: z.enum(["active", "locked", "disabled"]),
  reason: z.string().trim().min(2).max(500),
})

export const deleteUserSchema = z.object({
  reason: z.string().trim().min(2).max(500),
})

export const presenceUpdateSchema = z.object({
  presence: z.enum(["online", "offline", "busy", "away"]),
})

export const csvImportSchema = z.object({
  csv: z.string().min(1).max(2_000_000),
  initialPassword: z.string().min(8).max(128).default("Welcome123!"),
})

export type EnterpriseUpdateInput = z.infer<typeof enterpriseUpdateSchema>
export type DepartmentCreateInput = z.infer<typeof departmentCreateSchema>
export type DepartmentUpdateInput = z.infer<typeof departmentUpdateSchema>
export type OrganizationUserCreateInput = z.infer<typeof organizationUserCreateSchema>
export type OrganizationUserUpdateInput = z.infer<typeof organizationUserUpdateSchema>
