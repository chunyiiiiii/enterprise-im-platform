import { Router } from "express"
import multer from "multer"
import { z } from "zod"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { sendSuccess } from "../../http/response.js"
import { badRequest } from "../../http/errors.js"
import { cleanupExpiredUploads, completeUpload, createFile, createFileAccessTicket, createUploadSession, deleteFile, getFileForTransfer, getUploadSession, listFiles, requestOcr, resolveFileAccessTicket, saveChunk, storageStats } from "./file.service.js"

export const fileRouter = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024, files: 1 } })
const id = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? ""

fileRouter.get("/media/:ticket", async (request, response) => {
  const { action, file } = await resolveFileAccessTicket(id(request.params.ticket))
  response.setHeader("Cache-Control", "private, no-store")
  response.setHeader("Accept-Ranges", "bytes")
  if (action === "download") response.download(file.storagePath, file.name)
  else response.type(file.mimeType).sendFile(file.storagePath)
})
fileRouter.use("/files", authenticate)
fileRouter.use("/uploads", authenticate)
fileRouter.get("/files", async (request, response) => sendSuccess(response, await listFiles(requireAuthContext(request).userId, z.string().max(100).catch("").parse(request.query.keyword), z.enum(["all", "image", "video", "audio", "other"]).catch("all").parse(request.query.type))))
fileRouter.get("/files/stats", async (request, response) => sendSuccess(response, await storageStats(requireAuthContext(request).userId)))
fileRouter.post("/files", upload.single("file"), async (request, response) => { if (!request.file) throw badRequest("请选择文件"); const auth = requireAuthContext(request); return sendSuccess(response, await createFile(auth.userId, auth.enterpriseId, request.file, typeof request.body.conversationId === "string" && request.body.conversationId ? request.body.conversationId : undefined), 201) })
fileRouter.post("/files/:fileId/access", async (request, response) => sendSuccess(response, await createFileAccessTicket(id(request.params.fileId), requireAuthContext(request).userId, z.object({ action: z.enum(["preview", "download"]) }).parse(request.body).action)))
fileRouter.get("/files/:fileId/download", async (request, response) => { const file = await getFileForTransfer(id(request.params.fileId), requireAuthContext(request).userId, "download"); response.download(file.storagePath, file.name) })
fileRouter.get("/files/:fileId/preview", async (request, response) => { const file = await getFileForTransfer(id(request.params.fileId), requireAuthContext(request).userId, "preview"); response.type(file.mimeType).sendFile(file.storagePath) })
fileRouter.delete("/files/:fileId", async (request, response) => sendSuccess(response, await deleteFile(id(request.params.fileId), requireAuthContext(request).userId)))
fileRouter.post("/files/:fileId/ocr", async (request, response) => sendSuccess(response, await requestOcr(id(request.params.fileId), requireAuthContext(request).userId)))
fileRouter.post("/uploads", async (request, response) => { const auth = requireAuthContext(request); const input = z.object({ fileName: z.string().min(1).max(180), mimeType: z.string().max(200).default("application/octet-stream"), fileSize: z.number().int().positive(), chunkSize: z.number().int().positive().optional() }).parse(request.body); return sendSuccess(response, await createUploadSession(auth.userId, auth.enterpriseId, input), 201) })
fileRouter.get("/uploads/:uploadId", async (request, response) => sendSuccess(response, await getUploadSession(id(request.params.uploadId), requireAuthContext(request).userId)))
fileRouter.put("/uploads/:uploadId/chunks/:index", upload.single("chunk"), async (request, response) => { if (!request.file) throw badRequest("缺少文件分片"); return sendSuccess(response, await saveChunk(id(request.params.uploadId), requireAuthContext(request).userId, z.coerce.number().int().nonnegative().parse(request.params.index), request.file)) })
fileRouter.post("/uploads/:uploadId/complete", async (request, response) => { const auth = requireAuthContext(request); const input = z.object({ conversationId: z.string().min(1).optional() }).parse(request.body); return sendSuccess(response, await completeUpload(id(request.params.uploadId), auth.userId, auth.enterpriseId, input.conversationId)) })
fileRouter.post("/uploads/cleanup", async (request, response) => sendSuccess(response, await cleanupExpiredUploads(requireAuthContext(request).userId)))
