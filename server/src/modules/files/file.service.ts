import { createHash, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { extname, join, resolve } from "node:path"
import jwt, { type JwtPayload } from "jsonwebtoken"
import type { FileAssetDTO } from "../../../../shared/contracts.js"
import { config } from "../../config.js"
import { prisma } from "../../db.js"
import { badRequest, forbidden, notFound } from "../../http/errors.js"
import { requireConversationMember } from "../conversations/conversation.service.js"

const storageRoot = resolve(process.cwd(), "storage")
const assetRoot = join(storageRoot, "assets")
const uploadRoot = join(storageRoot, "uploads")
const blockedExtensions = new Set(["exe", "dll", "bat", "cmd", "com", "msi", "ps1", "sh", "js"])
const previewableMimePrefixes = ["image/", "audio/", "video/"]

function normalizeUploadedName(value: string) {
  const characters = [...value]
  if (!characters.some((character) => character.charCodeAt(0) >= 128 && character.charCodeAt(0) <= 255) || characters.some((character) => character.charCodeAt(0) > 255)) return value
  const decoded = Buffer.from(value, "latin1").toString("utf8")
  return decoded.includes("�") ? value : decoded
}

function safeName(value: string) {
  const reserved = new Set(["\\", "/", ":", "*", "?", '"', "<", ">", "|"])
  const normalized = Array.from(normalizeUploadedName(value), (character) => character.charCodeAt(0) < 32 || reserved.has(character) ? "_" : character).join("").trim()
  return normalized.slice(0, 180) || "file"
}

function extensionOf(name: string) {
  return extname(name).replace(/^\./, "").toLowerCase()
}

async function ensureStorage() {
  await Promise.all([mkdir(assetRoot, { recursive: true }), mkdir(uploadRoot, { recursive: true })])
}

async function policy(enterpriseId: string) {
  const records = await prisma.systemSetting.findMany({ where: { enterpriseId, key: { in: ["filePolicy", "maxFileSize", "allowedFileExtensions", "blockedFileExtensions"] } } })
  const values = new Map(records.map((record) => [record.key, JSON.parse(record.valueJson) as unknown]))
  const configured = (values.get("filePolicy") as { maxFileSize?: number; allowedFileExtensions?: string[]; blockedFileExtensions?: string[] } | undefined) ?? {}
  return {
    maxFileSize: Number(values.get("maxFileSize") ?? configured.maxFileSize ?? 50 * 1024 * 1024),
    allowed: new Set(((values.get("allowedFileExtensions") as string[] | undefined) ?? configured.allowedFileExtensions ?? []).map((item) => item.toLowerCase())),
    blocked: new Set([...blockedExtensions, ...((values.get("blockedFileExtensions") as string[] | undefined) ?? configured.blockedFileExtensions ?? []).map((item) => item.toLowerCase())]),
  }
}

async function validateFile(enterpriseId: string, fileName: string, size: number) {
  const rules = await policy(enterpriseId)
  const extension = extensionOf(fileName)
  if (size <= 0 || size > rules.maxFileSize) throw badRequest(`文件大小必须在 1 字节到 ${rules.maxFileSize} 字节之间`)
  if (rules.blocked.has(extension)) throw forbidden("该文件格式已被企业安全策略禁止")
  if (rules.allowed.size && !rules.allowed.has(extension)) throw forbidden("该文件格式不在企业允许列表中")
}

function mapFile(file: { id: string; ownerId: string; conversationId: string | null; name: string; mimeType: string; extension: string; size: number; sha256: string; status: string; createdAt: Date }) : FileAssetDTO {
  const ready = file.status === "ready"
  const previewable = previewableMimePrefixes.some((prefix) => file.mimeType.startsWith(prefix)) || file.mimeType === "application/pdf"
  return { id: file.id, ownerId: file.ownerId, conversationId: file.conversationId, name: normalizeUploadedName(file.name), mimeType: file.mimeType, extension: file.extension, size: file.size, sha256: file.sha256, status: file.status === "uploading" || file.status === "failed" || file.status === "deleted" ? file.status : "ready", downloadUrl: ready ? `/files/${file.id}/download` : null, previewUrl: ready && previewable ? `/files/${file.id}/preview` : null, createdAt: file.createdAt.toISOString() }
}

async function assertConversation(conversationId: string | undefined, userId: string) {
  if (conversationId) await requireConversationMember(conversationId, userId)
}

export async function createFile(userId: string, enterpriseId: string, file: Express.Multer.File, conversationId?: string) {
  await assertConversation(conversationId, userId)
  await validateFile(enterpriseId, file.originalname, file.size)
  await ensureStorage()
  const name = safeName(file.originalname)
  const extension = extensionOf(name)
  const sha256 = createHash("sha256").update(file.buffer).digest("hex")
  const storedName = `${randomUUID()}${extension ? `.${extension}` : ""}`
  const storagePath = join(assetRoot, storedName)
  await writeFile(storagePath, file.buffer)
  const created = await prisma.fileAsset.create({ data: { ownerId: userId, conversationId, name, storedName, mimeType: file.mimetype || "application/octet-stream", extension, size: file.size, sha256, storagePath } })
  await prisma.fileTransferLog.create({ data: { fileAssetId: created.id, userId, action: "upload", bytes: file.size } })
  return mapFile(created)
}

export async function createUploadSession(userId: string, enterpriseId: string, input: { fileName: string; mimeType: string; fileSize: number; chunkSize?: number }) {
  await validateFile(enterpriseId, input.fileName, input.fileSize)
  await ensureStorage()
  const chunkSize = Math.min(Math.max(input.chunkSize ?? 1024 * 1024, 256 * 1024), 5 * 1024 * 1024)
  const created = await prisma.uploadSession.create({ data: { ownerId: userId, fileName: safeName(input.fileName), mimeType: input.mimeType || "application/octet-stream", fileSize: input.fileSize, chunkSize, totalChunks: Math.ceil(input.fileSize / chunkSize), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } })
  await mkdir(join(uploadRoot, created.id), { recursive: true })
  return { id: created.id, fileName: created.fileName, fileSize: created.fileSize, chunkSize: created.chunkSize, uploadedChunks: [] as number[], expiresAt: created.expiresAt.toISOString() }
}

export async function getUploadSession(sessionId: string, userId: string) {
  const session = await prisma.uploadSession.findFirst({ where: { id: sessionId, ownerId: userId } })
  if (!session) throw notFound("上传会话不存在")
  return { id: session.id, fileName: session.fileName, fileSize: session.fileSize, chunkSize: session.chunkSize, uploadedChunks: JSON.parse(session.uploadedChunksJson) as number[], expiresAt: session.expiresAt.toISOString() }
}

export async function saveChunk(sessionId: string, userId: string, index: number, file: Express.Multer.File) {
  const session = await prisma.uploadSession.findFirst({ where: { id: sessionId, ownerId: userId, status: { in: ["pending", "uploading"] } } })
  if (!session || session.expiresAt <= new Date()) throw notFound("上传会话不存在或已过期")
  if (index < 0 || index >= session.totalChunks) throw badRequest("分片序号超出范围")
  if (file.size > session.chunkSize || (index < session.totalChunks - 1 && file.size !== session.chunkSize)) throw badRequest("分片大小不符合上传会话约定")
  const directory = join(uploadRoot, session.id)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, `${index}.part`), file.buffer)
  const uploaded = [...new Set([...(JSON.parse(session.uploadedChunksJson) as number[]), index])].sort((a, b) => a - b)
  await prisma.uploadSession.update({ where: { id: session.id }, data: { uploadedChunksJson: JSON.stringify(uploaded), status: "uploading" } })
  return { uploadedChunks: uploaded, complete: uploaded.length === session.totalChunks }
}

export async function completeUpload(sessionId: string, userId: string, enterpriseId: string, conversationId?: string) {
  const session = await prisma.uploadSession.findFirst({ where: { id: sessionId, ownerId: userId } })
  if (!session || session.expiresAt <= new Date()) throw notFound("上传会话不存在或已过期")
  await assertConversation(conversationId, userId)
  await validateFile(enterpriseId, session.fileName, session.fileSize)
  const uploaded = JSON.parse(session.uploadedChunksJson) as number[]
  if (uploaded.length !== session.totalChunks) throw badRequest("文件分片尚未全部上传", { uploaded, totalChunks: session.totalChunks })
  const buffers = await Promise.all(Array.from({ length: session.totalChunks }, (_, index) => readFile(join(uploadRoot, session.id, `${index}.part`))))
  const content = Buffer.concat(buffers)
  if (content.length !== session.fileSize) throw badRequest("合并后的文件大小与声明不一致")
  const extension = extensionOf(session.fileName)
  const storedName = `${randomUUID()}${extension ? `.${extension}` : ""}`
  const temporaryPath = join(uploadRoot, session.id, "complete.tmp")
  const storagePath = join(assetRoot, storedName)
  await writeFile(temporaryPath, content)
  await rename(temporaryPath, storagePath)
  const asset = await prisma.fileAsset.create({ data: { ownerId: userId, conversationId, name: session.fileName, storedName, mimeType: session.mimeType, extension, size: content.length, sha256: createHash("sha256").update(content).digest("hex"), storagePath } })
  await prisma.$transaction([prisma.uploadSession.update({ where: { id: session.id }, data: { status: "completed", fileAssetId: asset.id } }), prisma.fileTransferLog.create({ data: { fileAssetId: asset.id, userId, action: "upload", bytes: asset.size } })])
  await rm(join(uploadRoot, session.id), { recursive: true, force: true })
  return mapFile(asset)
}

export async function listFiles(userId: string, keyword = "", type = "all") {
  const files = await prisma.fileAsset.findMany({ where: { deletedAt: null, OR: [{ ownerId: userId }, { conversation: { members: { some: { userId, leftAt: null } } } }], ...(keyword ? { name: { contains: keyword } } : {}), ...(type === "all" ? {} : type === "image" ? { mimeType: { startsWith: "image/" } } : type === "video" ? { mimeType: { startsWith: "video/" } } : type === "audio" ? { mimeType: { startsWith: "audio/" } } : { NOT: [{ mimeType: { startsWith: "image/" } }, { mimeType: { startsWith: "video/" } }, { mimeType: { startsWith: "audio/" } }] }) }, orderBy: { createdAt: "desc" }, take: 200 })
  return files.map(mapFile)
}

export async function requireFile(fileId: string, userId: string) {
  const file = await prisma.fileAsset.findFirst({ where: { id: fileId, deletedAt: null } })
  if (!file) throw notFound("文件不存在")
  if (file.ownerId !== userId) {
    if (!file.conversationId) throw forbidden("无权访问该文件")
    await requireConversationMember(file.conversationId, userId)
  }
  return file
}

export async function getFileForTransfer(fileId: string, userId: string, action: "download" | "preview") {
  const file = await requireFile(fileId, userId)
  if (action === "preview" && !previewableMimePrefixes.some((prefix) => file.mimeType.startsWith(prefix)) && file.mimeType !== "application/pdf") throw forbidden("该文件类型不支持在线预览，请安全下载后打开")
  await prisma.fileTransferLog.create({ data: { fileAssetId: file.id, userId, action, bytes: file.size } })
  return { ...file, name: normalizeUploadedName(file.name) }
}

export async function createFileAccessTicket(fileId: string, userId: string, action: "download" | "preview") {
  await getFileForTransfer(fileId, userId, action)
  const ticket = jwt.sign({ fileId, userId, action, type: "file-access" }, config.jwtAccessSecret, {
    algorithm: "HS256",
    audience: "im-file-media",
    expiresIn: 5 * 60,
    issuer: "im-server",
    subject: userId,
  })
  return { url: `/api/v1/media/${ticket}`, expiresInSeconds: 300 }
}

export async function createAdminFileAccessTicket(fileId: string, userId: string, enterpriseId: string, action: "download" | "preview") {
  const file = await prisma.fileAsset.findFirst({ where: { id: fileId, deletedAt: null, owner: { enterpriseId } } })
  if (!file) throw notFound("文件不存在")
  if (action === "preview" && !previewableMimePrefixes.some((prefix) => file.mimeType.startsWith(prefix)) && file.mimeType !== "application/pdf") throw forbidden("该文件类型不支持在线预览，请安全下载后打开")
  await prisma.fileTransferLog.create({ data: { fileAssetId: file.id, userId, action, bytes: file.size } })
  const ticket = jwt.sign({ fileId, userId, enterpriseId, action, type: "admin-file-access" }, config.jwtAccessSecret, {
    algorithm: "HS256",
    audience: "im-file-media",
    expiresIn: 5 * 60,
    issuer: "im-server",
    subject: userId,
  })
  return { url: `/api/v1/media/${ticket}`, expiresInSeconds: 300 }
}

export async function resolveFileAccessTicket(ticket: string) {
  let payload: string | JwtPayload
  try {
    payload = jwt.verify(ticket, config.jwtAccessSecret, { algorithms: ["HS256"], audience: "im-file-media", issuer: "im-server" })
  } catch {
    throw forbidden("文件访问授权已过期，请重新打开")
  }
  if (typeof payload === "string" || !["file-access", "admin-file-access"].includes(String(payload.type)) || typeof payload.fileId !== "string" || typeof payload.userId !== "string" || (payload.action !== "download" && payload.action !== "preview")) throw forbidden("文件访问授权无效")
  const action = payload.action as "download" | "preview"
  const file = payload.type === "admin-file-access" && typeof payload.enterpriseId === "string"
    ? await prisma.fileAsset.findFirst({ where: { id: payload.fileId, deletedAt: null, owner: { enterpriseId: payload.enterpriseId } } })
    : await requireFile(payload.fileId, payload.userId)
  if (!file) throw notFound("文件不存在")
  return { action, file: { ...file, name: normalizeUploadedName(file.name) } }
}

export async function requestOcr(fileId: string, userId: string) {
  const file = await requireFile(fileId, userId)
  if (!file.mimeType.startsWith("image/")) throw badRequest("只有图片文件可以进行 OCR 识别")
  return { available: false, text: "", message: "当前部署未配置 OCR 服务，文件权限校验已通过" }
}

export async function deleteFile(fileId: string, userId: string) {
  const file = await requireFile(fileId, userId)
  if (file.ownerId !== userId) throw forbidden("只有上传者可以删除文件")
  await prisma.fileAsset.update({ where: { id: file.id }, data: { status: "deleted", deletedAt: new Date() } })
  await prisma.fileTransferLog.create({ data: { fileAssetId: file.id, userId, action: "delete" } })
  return { deleted: true as const }
}

export async function cleanupExpiredUploads(userId: string) {
  const expired = await prisma.uploadSession.findMany({ where: { ownerId: userId, expiresAt: { lt: new Date() }, status: { not: "completed" } } })
  await prisma.uploadSession.updateMany({ where: { id: { in: expired.map((item) => item.id) } }, data: { status: "expired" } })
  await Promise.all(expired.map((item) => rm(join(uploadRoot, item.id), { recursive: true, force: true })))
  return { cleaned: expired.length }
}

export async function storageStats(userId: string) {
  const files = await prisma.fileAsset.findMany({ where: { ownerId: userId, deletedAt: null }, select: { size: true, mimeType: true } })
  return { totalBytes: files.reduce((sum, file) => sum + file.size, 0), fileCount: files.length, byType: { images: files.filter((file) => file.mimeType.startsWith("image/")).reduce((sum, file) => sum + file.size, 0), videos: files.filter((file) => file.mimeType.startsWith("video/")).reduce((sum, file) => sum + file.size, 0), audio: files.filter((file) => file.mimeType.startsWith("audio/")).reduce((sum, file) => sum + file.size, 0), other: files.filter((file) => !previewableMimePrefixes.some((prefix) => file.mimeType.startsWith(prefix))).reduce((sum, file) => sum + file.size, 0) } }
}
