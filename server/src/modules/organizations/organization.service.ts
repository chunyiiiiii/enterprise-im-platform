import { hash } from "bcryptjs"
import type { Prisma } from "../../../generated/prisma/client.js"
import type {
  CsvImportResultDTO,
  DepartmentDTO,
  DepartmentTreeNodeDTO,
  EnterpriseDTO,
  OrganizationMemberDTO,
  OrganizationMembershipDTO,
  OrganizationSearchDTO,
  OrganizationUserDTO,
  PaginatedResult,
  UserAccountStatus,
  UserDTO,
  UserPresence,
} from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"
import { badRequest, conflict, forbidden, notFound } from "../../http/errors.js"
import type {
  DepartmentCreateInput,
  DepartmentUpdateInput,
  EnterpriseUpdateInput,
  OrganizationUserCreateInput,
  OrganizationUserUpdateInput,
} from "./organization.schemas.js"

const organizationUserInclude = {
  profile: true,
  departmentMemberships: {
    include: { department: true },
    orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
  },
  _count: { select: { devices: true } },
} satisfies Prisma.UserInclude

type OrganizationUser = Prisma.UserGetPayload<{ include: typeof organizationUserInclude }>

export interface AuditContext {
  actorId: string
  enterpriseId: string
  requestId: string
  ip?: string
}

interface PaginationInput {
  page: number
  pageSize: number
  keyword?: string
}

function isDatabaseError(error: unknown, code: string) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code
}

function normalizeAccountStatus(status: string): UserAccountStatus {
  return status === "active" ? "active" : status === "locked" ? "locked" : "disabled"
}

function normalizePresence(presence: string): UserPresence {
  return ["online", "offline", "busy", "away"].includes(presence)
    ? (presence as UserPresence)
    : "offline"
}

function mapUser(user: OrganizationUser): UserDTO {
  return {
    id: user.id,
    enterpriseId: user.enterpriseId,
    departmentIds: user.departmentMemberships.map(({ departmentId }) => departmentId),
    name: user.name,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    email: user.email,
    employeeNumber: user.employeeNumber,
    jobTitle: user.profile?.jobTitle ?? null,
    region: user.profile?.region ?? null,
    shortNumber: user.profile?.shortNumber ?? null,
    signature: user.profile?.signature ?? null,
    presence: normalizePresence(user.presence),
    accountStatus: normalizeAccountStatus(user.status),
    isOfficial: user.isOfficial,
    isRobot: user.isRobot,
    deviceCount: user._count.devices,
    multiDeviceEnabled: user.multiDeviceEnabled,
    maxDevices: user.maxDevices,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

function mapMembership(
  membership: OrganizationUser["departmentMemberships"][number],
): OrganizationMembershipDTO {
  return {
    departmentId: membership.departmentId,
    departmentName: membership.department.name,
    jobTitle: membership.jobTitle,
    isPrimary: membership.isPrimary,
    isDepartmentManager: membership.isManager,
    canBroadcast: membership.canBroadcast,
    canViewDepartment: membership.canViewDepartment,
    joinedAt: membership.joinedAt.toISOString(),
  }
}

function mapOrganizationUser(user: OrganizationUser): OrganizationUserDTO {
  return {
    user: mapUser(user),
    memberships: user.departmentMemberships.map(mapMembership),
  }
}

function mapEnterprise(
  enterprise: { id: string; code: string; name: string; logoUrl: string | null; status: string; createdAt: Date },
  memberCount: number,
): EnterpriseDTO {
  return {
    id: enterprise.id,
    code: enterprise.code,
    name: enterprise.name,
    logoUrl: enterprise.logoUrl,
    status: enterprise.status === "active" ? "active" : "disabled",
    memberCount,
    createdAt: enterprise.createdAt.toISOString(),
  }
}

async function findOrganizationUserById(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, include: organizationUserInclude })
}

async function requireOrganizationUser(userId: string, enterpriseId: string) {
  const user = await findOrganizationUserById(userId)
  if (!user || user.enterpriseId !== enterpriseId || user.deletedAt) {
    throw notFound("成员不存在")
  }
  return user
}

async function requireDepartment(departmentId: string, enterpriseId: string) {
  const department = await prisma.department.findFirst({
    where: { id: departmentId, enterpriseId, deletedAt: null },
  })
  if (!department) throw notFound("部门不存在")
  return department
}

async function validateMembershipDepartments(
  enterpriseId: string,
  memberships: OrganizationUserCreateInput["memberships"],
) {
  const departmentIds = memberships.map(({ departmentId }) => departmentId)
  const count = await prisma.department.count({
    where: { id: { in: departmentIds }, enterpriseId, deletedAt: null, status: "active" },
  })
  if (count !== departmentIds.length) {
    throw badRequest("成员部门包含不存在、已删除或已停用的部门")
  }
}

async function writeAudit(
  context: AuditContext,
  action: string,
  resourceType: string,
  resourceId: string | null,
  before: unknown,
  after: unknown,
  reason?: string,
) {
  await prisma.auditLog.create({
    data: {
      enterpriseId: context.enterpriseId,
      actorId: context.actorId,
      action,
      resourceType,
      resourceId,
      reason,
      requestId: context.requestId,
      beforeJson: before === null ? null : JSON.stringify(before),
      afterJson: after === null ? null : JSON.stringify(after),
      ip: context.ip,
    },
  })
}

async function listDepartmentRecords(enterpriseId: string) {
  return prisma.department.findMany({
    where: { enterpriseId, deletedAt: null, status: "active" },
    include: {
      members: {
        where: { user: { deletedAt: null } },
        select: { userId: true },
      },
    },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  })
}

function mapDepartments(
  departments: Awaited<ReturnType<typeof listDepartmentRecords>>,
): DepartmentDTO[] {
  const byId = new Map(departments.map((department) => [department.id, department]))
  const childrenByParent = new Map<string, string[]>()
  for (const department of departments) {
    if (!department.parentId) continue
    const children = childrenByParent.get(department.parentId) ?? []
    children.push(department.id)
    childrenByParent.set(department.parentId, children)
  }
  const memberCache = new Map<string, Set<string>>()
  const getMembersInSubtree = (departmentId: string, visiting = new Set<string>()): Set<string> => {
    const cached = memberCache.get(departmentId)
    if (cached) return cached
    if (visiting.has(departmentId)) return new Set()
    const nextVisiting = new Set(visiting).add(departmentId)
    const department = byId.get(departmentId)
    const members = new Set(department?.members.map(({ userId }) => userId) ?? [])
    for (const childId of childrenByParent.get(departmentId) ?? []) {
      for (const userId of getMembersInSubtree(childId, nextVisiting)) members.add(userId)
    }
    memberCache.set(departmentId, members)
    return members
  }
  const pathCache = new Map<string, Array<{ id: string; name: string }>>()
  const getPath = (departmentId: string) => {
    const cached = pathCache.get(departmentId)
    if (cached) return cached
    const path: Array<{ id: string; name: string }> = []
    const visited = new Set<string>()
    let current = byId.get(departmentId)
    while (current && !visited.has(current.id)) {
      visited.add(current.id)
      path.unshift({ id: current.id, name: current.name })
      current = current.parentId ? byId.get(current.parentId) : undefined
    }
    pathCache.set(departmentId, path)
    return path
  }

  return departments.map((department) => ({
    id: department.id,
    enterpriseId: department.enterpriseId,
    parentId: department.parentId,
    name: department.name,
    order: department.order,
    memberCount: getMembersInSubtree(department.id).size,
    path: getPath(department.id),
    createdAt: department.createdAt.toISOString(),
    updatedAt: department.updatedAt.toISOString(),
  }))
}

function toDepartmentTree(departments: DepartmentDTO[]): DepartmentTreeNodeDTO[] {
  const nodes = new Map<string, DepartmentTreeNodeDTO>(
    departments.map((department) => [department.id, { ...department, children: [] }]),
  )
  const roots: DepartmentTreeNodeDTO[] = []
  for (const department of departments) {
    const node = nodes.get(department.id)
    if (!node) continue
    const parent = department.parentId ? nodes.get(department.parentId) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  return roots
}

export async function getEnterprise(enterpriseId: string) {
  const enterprise = await prisma.enterprise.findFirst({
    where: { id: enterpriseId, deletedAt: null },
  })
  if (!enterprise) throw notFound("企业不存在")
  const memberCount = await prisma.user.count({ where: { enterpriseId, deletedAt: null } })
  return mapEnterprise(enterprise, memberCount)
}

export async function updateEnterprise(
  context: AuditContext,
  input: EnterpriseUpdateInput,
) {
  const before = await getEnterprise(context.enterpriseId)
  const enterprise = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.enterprise.update({
      where: { id: context.enterpriseId },
      data: input,
    })
    if (input.name) {
      const roots = await transaction.department.findMany({ where: { enterpriseId: context.enterpriseId, parentId: null, deletedAt: null, status: "active" }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] })
      const companyRoot = roots.find((department) => department.name === before.name) ?? (roots.length === 1 ? roots[0] : undefined)
      if (companyRoot && companyRoot.name !== input.name) await transaction.department.update({ where: { id: companyRoot.id }, data: { name: input.name } })
    }
    return updated
  })
  const memberCount = await prisma.user.count({
    where: { enterpriseId: context.enterpriseId, deletedAt: null },
  })
  const after = mapEnterprise(enterprise, memberCount)
  await writeAudit(context, "enterprise.update", "enterprise", enterprise.id, before, after)
  return after
}

export async function listDepartmentTree(enterpriseId: string) {
  return toDepartmentTree(mapDepartments(await listDepartmentRecords(enterpriseId)))
}

export async function getDepartment(departmentId: string, enterpriseId: string) {
  await requireDepartment(departmentId, enterpriseId)
  const departments = mapDepartments(await listDepartmentRecords(enterpriseId))
  const department = departments.find(({ id }) => id === departmentId)
  if (!department) throw notFound("部门不存在")
  return department
}

export async function createDepartment(
  context: AuditContext,
  input: DepartmentCreateInput,
) {
  if (input.parentId) await requireDepartment(input.parentId, context.enterpriseId)
  try {
    const department = await prisma.department.create({
      data: { ...input, parentId: input.parentId ?? null, enterpriseId: context.enterpriseId },
    })
    const after = await getDepartment(department.id, context.enterpriseId)
    await writeAudit(context, "department.create", "department", department.id, null, after)
    return after
  } catch (error) {
    if (isDatabaseError(error, "P2002")) throw conflict("同级部门名称不能重复")
    throw error
  }
}

async function assertValidDepartmentParent(
  departmentId: string,
  parentId: string | null | undefined,
  enterpriseId: string,
) {
  if (!parentId) return
  if (parentId === departmentId) throw badRequest("部门不能成为自己的上级")
  let current = await requireDepartment(parentId, enterpriseId)
  const visited = new Set<string>()
  while (current.parentId) {
    if (current.parentId === departmentId) throw badRequest("不能将部门移动到自己的子部门")
    if (visited.has(current.id)) throw conflict("检测到无效的部门层级")
    visited.add(current.id)
    current = await requireDepartment(current.parentId, enterpriseId)
  }
}

export async function updateDepartment(
  context: AuditContext,
  departmentId: string,
  input: DepartmentUpdateInput,
) {
  const before = await getDepartment(departmentId, context.enterpriseId)
  if (input.parentId !== undefined) {
    await assertValidDepartmentParent(departmentId, input.parentId, context.enterpriseId)
  }
  try {
    await prisma.department.update({
      where: { id: departmentId },
      data: { ...input, parentId: input.parentId === undefined ? undefined : input.parentId },
    })
    const after = await getDepartment(departmentId, context.enterpriseId)
    await writeAudit(context, "department.update", "department", departmentId, before, after)
    return after
  } catch (error) {
    if (isDatabaseError(error, "P2002")) throw conflict("同级部门名称不能重复")
    throw error
  }
}

export async function deleteDepartment(context: AuditContext, departmentId: string) {
  const before = await getDepartment(departmentId, context.enterpriseId)
  const [children, members] = await Promise.all([
    prisma.department.count({ where: { parentId: departmentId, deletedAt: null } }),
    prisma.departmentMember.count({ where: { departmentId } }),
  ])
  if (children > 0 || members > 0) {
    throw conflict("请先移动子部门和成员，再删除该部门", { children, members })
  }
  await prisma.department.update({
    where: { id: departmentId },
    data: { status: "deleted", deletedAt: new Date() },
  })
  await writeAudit(context, "department.delete", "department", departmentId, before, null)
}

export async function listDepartmentMembers(
  enterpriseId: string,
  departmentId: string,
  pagination: PaginationInput,
): Promise<PaginatedResult<OrganizationMemberDTO>> {
  await requireDepartment(departmentId, enterpriseId)
  const departments = await listDepartmentRecords(enterpriseId)
  const departmentIds = new Set([departmentId])
  let added = true
  while (added) {
    added = false
    for (const department of departments) {
      if (department.parentId && departmentIds.has(department.parentId) && !departmentIds.has(department.id)) {
        departmentIds.add(department.id)
        added = true
      }
    }
  }
  const where: Prisma.DepartmentMemberWhereInput = {
    departmentId: { in: [...departmentIds] },
    user: {
      enterpriseId,
      deletedAt: null,
      ...(pagination.keyword
        ? {
            OR: [
              { name: { contains: pagination.keyword } },
              { username: { contains: pagination.keyword } },
              { phone: { contains: pagination.keyword } },
              { employeeNumber: { contains: pagination.keyword } },
            ],
          }
        : {}),
    },
  }
  const memberships = await prisma.departmentMember.findMany({
    where,
    include: { user: { include: organizationUserInclude } },
    orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
  })
  const uniqueMemberships = [...memberships.reduce((byUser, membership) => {
    const existing = byUser.get(membership.userId)
    if (!existing || (!existing.isPrimary && membership.isPrimary)) byUser.set(membership.userId, membership)
    return byUser
  }, new Map<string, typeof memberships[number]>()).values()]
  const total = uniqueMemberships.length
  const pageMemberships = uniqueMemberships.slice((pagination.page - 1) * pagination.pageSize, pagination.page * pagination.pageSize)
  return {
    items: pageMemberships.map((membership) => ({
      user: mapUser(membership.user),
      departmentId: membership.departmentId,
      jobTitle: membership.jobTitle,
      isPrimary: membership.isPrimary,
      isDepartmentManager: membership.isManager,
      canBroadcast: membership.canBroadcast,
      canViewDepartment: membership.canViewDepartment,
      deviceCount: membership.user._count.devices,
      joinedAt: membership.joinedAt.toISOString(),
    })),
    pageInfo: {
      page: pagination.page,
      pageSize: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    },
  }
}

export async function searchOrganization(
  enterpriseId: string,
  keyword: string,
): Promise<OrganizationSearchDTO> {
  const normalizedKeyword = keyword.trim()
  if (!normalizedKeyword) return { departments: [], members: [] }
  const [allDepartments, users] = await Promise.all([
    listDepartmentRecords(enterpriseId),
    prisma.user.findMany({
      where: {
        enterpriseId,
        deletedAt: null,
        OR: [
          { name: { contains: normalizedKeyword } },
          { username: { contains: normalizedKeyword } },
          { phone: { contains: normalizedKeyword } },
          { email: { contains: normalizedKeyword } },
          { employeeNumber: { contains: normalizedKeyword } },
          { profile: { is: { jobTitle: { contains: normalizedKeyword } } } },
          {
            departmentMemberships: {
              some: { department: { name: { contains: normalizedKeyword } } },
            },
          },
        ],
      },
      include: organizationUserInclude,
      take: 30,
      orderBy: { name: "asc" },
    }),
  ])
  return {
    departments: mapDepartments(allDepartments).filter(({ name }) => name.includes(normalizedKeyword)),
    members: users.map(mapOrganizationUser),
  }
}

export async function getOrganizationUser(userId: string, enterpriseId: string) {
  return mapOrganizationUser(await requireOrganizationUser(userId, enterpriseId))
}

export async function listOrganizationUsers(
  enterpriseId: string,
  pagination: PaginationInput & { status?: UserAccountStatus },
): Promise<PaginatedResult<OrganizationUserDTO>> {
  const where = {
    enterpriseId,
    deletedAt: null,
    ...(pagination.status ? { status: pagination.status } : {}),
    ...(pagination.keyword
      ? {
          OR: [
            { name: { contains: pagination.keyword } },
            { username: { contains: pagination.keyword } },
            { phone: { contains: pagination.keyword } },
            { email: { contains: pagination.keyword } },
            { employeeNumber: { contains: pagination.keyword } },
          ],
        }
      : {}),
  }
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: organizationUserInclude,
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    prisma.user.count({ where }),
  ])
  return {
    items: users.map(mapOrganizationUser),
    pageInfo: {
      page: pagination.page,
      pageSize: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    },
  }
}

function membershipCreateData(
  memberships: OrganizationUserCreateInput["memberships"],
) {
  return memberships.map((membership) => ({
    departmentId: membership.departmentId,
    jobTitle: membership.jobTitle ?? null,
    isPrimary: membership.isPrimary,
    isManager: membership.isDepartmentManager,
    canBroadcast: membership.canBroadcast,
    canViewDepartment: membership.canViewDepartment,
  }))
}

export async function createOrganizationUser(
  context: AuditContext,
  input: OrganizationUserCreateInput,
  reason = "创建成员",
) {
  await validateMembershipDepartments(context.enterpriseId, input.memberships)
  const passwordHash = await hash(input.password, 10)
  try {
    const user = await prisma.user.create({
      data: {
        enterpriseId: context.enterpriseId,
        username: input.username.toLowerCase(),
        phone: input.phone,
        email: input.email?.toLowerCase() ?? null,
        passwordHash,
        name: input.name,
        employeeNumber: input.employeeNumber ?? null,
        avatarUrl: input.avatarUrl ?? null,
        multiDeviceEnabled: input.multiDeviceEnabled,
        maxDevices: input.maxDevices,
        profile: {
          create: {
            jobTitle: input.jobTitle ?? null,
            region: input.region ?? null,
            signature: input.signature ?? null,
            shortNumber: input.shortNumber ?? null,
          },
        },
        departmentMemberships: { create: membershipCreateData(input.memberships) },
      },
      include: organizationUserInclude,
    })
    const after = mapOrganizationUser(user)
    await writeAudit(context, "user.create", "user", user.id, null, after, reason)
    return after
  } catch (error) {
    if (isDatabaseError(error, "P2002")) {
      throw conflict("用户名、手机号、邮箱或员工编号已被使用")
    }
    throw error
  }
}

export async function updateOrganizationUser(
  context: AuditContext,
  userId: string,
  input: OrganizationUserUpdateInput,
) {
  const existing = await requireOrganizationUser(userId, context.enterpriseId)
  const before = mapOrganizationUser(existing)
  if (input.memberships) {
    await validateMembershipDepartments(context.enterpriseId, input.memberships)
  }
  const passwordHash = input.password ? await hash(input.password, 10) : undefined
  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: userId },
        data: {
          phone: input.phone,
          email: input.email === undefined ? undefined : input.email?.toLowerCase() ?? null,
          passwordHash,
          name: input.name,
          employeeNumber: input.employeeNumber,
          avatarUrl: input.avatarUrl,
          multiDeviceEnabled: input.multiDeviceEnabled,
          maxDevices: input.maxDevices,
          profile: {
            upsert: {
              create: {
                jobTitle: input.jobTitle ?? null,
                region: input.region ?? null,
                signature: input.signature ?? null,
                shortNumber: input.shortNumber ?? null,
              },
              update: {
                jobTitle: input.jobTitle,
                region: input.region,
                signature: input.signature,
                shortNumber: input.shortNumber,
              },
            },
          },
        },
      })
      if (input.memberships) {
        await transaction.departmentMember.deleteMany({ where: { userId } })
        await transaction.departmentMember.createMany({
          data: membershipCreateData(input.memberships).map((membership) => ({
            ...membership,
            userId,
          })),
        })
      }
    })
  } catch (error) {
    if (isDatabaseError(error, "P2002")) {
      throw conflict("手机号、邮箱或员工编号已被使用")
    }
    throw error
  }
  const updated = await requireOrganizationUser(userId, context.enterpriseId)
  const after = mapOrganizationUser(updated)
  await writeAudit(context, "user.update", "user", userId, before, after)
  return after
}

export async function updateOrganizationUserStatus(
  context: AuditContext,
  userId: string,
  status: UserAccountStatus,
  reason: string,
) {
  if (userId === context.actorId && status !== "active") {
    throw forbidden("不能冻结或禁用当前登录账号")
  }
  const existing = await requireOrganizationUser(userId, context.enterpriseId)
  const before = mapOrganizationUser(existing)
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: userId },
      data: { status, loginEnabled: status === "active", presence: status === "active" ? undefined : "offline" },
    })
    if (status !== "active") {
      await transaction.sessionToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      })
    }
  })
  const updated = await requireOrganizationUser(userId, context.enterpriseId)
  const after = mapOrganizationUser(updated)
  await writeAudit(context, `user.status.${status}`, "user", userId, before, after, reason)
  return after
}

export async function deleteOrganizationUser(
  context: AuditContext,
  userId: string,
  reason: string,
) {
  if (userId === context.actorId) throw forbidden("不能删除当前登录账号")
  const existing = await requireOrganizationUser(userId, context.enterpriseId)
  const before = mapOrganizationUser(existing)
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: userId },
      data: { deletedAt: new Date(), status: "disabled", loginEnabled: false, presence: "offline" },
    })
    await transaction.departmentMember.deleteMany({ where: { userId } })
    await transaction.sessionToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  })
  await writeAudit(context, "user.delete", "user", userId, before, null, reason)
}

export async function updateOwnPresence(
  userId: string,
  enterpriseId: string,
  presence: UserPresence,
) {
  await requireOrganizationUser(userId, enterpriseId)
  await prisma.user.update({ where: { id: userId }, data: { presence } })
  const updated = await requireOrganizationUser(userId, enterpriseId)
  return mapUser(updated)
}

function parseCsvLine(line: string) {
  const values: string[] = []
  let value = ""
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (character === "," && !quoted) {
      values.push(value.trim())
      value = ""
    } else {
      value += character
    }
  }
  values.push(value.trim())
  return values
}

export async function importOrganizationUsers(
  context: AuditContext,
  csv: string,
  initialPassword: string,
): Promise<CsvImportResultDTO> {
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) throw badRequest("CSV 至少需要表头和一行成员数据")
  const headers = parseCsvLine(lines[0] ?? "").map((header) => header.toLowerCase())
  const requiredHeaders = ["username", "phone", "name", "department"]
  if (requiredHeaders.some((header) => !headers.includes(header))) {
    throw badRequest("CSV 表头必须包含 username、phone、name、department")
  }
  const departments = await listDepartmentRecords(context.enterpriseId)
  const created: OrganizationUserDTO[] = []
  const failures: CsvImportResultDTO["failures"] = []

  for (let index = 1; index < lines.length; index += 1) {
    const values = parseCsvLine(lines[index] ?? "")
    const row = Object.fromEntries(headers.map((header, column) => [header, values[column] ?? ""]))
    const department = departments.find(
      ({ id, name }) => id === row.department || name === row.department,
    )
    if (!department) {
      failures.push({ row: index + 1, message: `部门不存在：${row.department}` })
      continue
    }
    try {
      const member = await createOrganizationUser(
        context,
        {
          username: row.username ?? "",
          phone: row.phone ?? "",
          email: row.email || null,
          password: initialPassword,
          name: row.name ?? "",
          employeeNumber: row.employeenumber || null,
          jobTitle: row.jobtitle || null,
          region: row.region || null,
          signature: row.signature || null,
          shortNumber: row.shortnumber || null,
          avatarUrl: null,
          multiDeviceEnabled: row.multideviceenabled !== "false",
          maxDevices: Number(row.maxdevices || 3),
          memberships: [{
            departmentId: department.id,
            jobTitle: row.jobtitle || null,
            isPrimary: true,
            isDepartmentManager: false,
            canBroadcast: false,
            canViewDepartment: true,
          }],
        },
        `CSV 批量导入第 ${index + 1} 行`,
      )
      created.push(member)
    } catch (error) {
      failures.push({ row: index + 1, message: error instanceof Error ? error.message : "导入失败" })
    }
  }
  return { created, failures }
}
