import type { ApiSuccess, FileAssetDTO, UploadSessionDTO } from "@shared/contracts"
import { browserTokenStorage, httpClient } from "./http"

function authHeaders(): Record<string, string> {
  const token = browserTokenStorage.getAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function fetchFileBlob(fileId: string, preview = false) {
  let response = await fetch(`/api/v1/files/${fileId}/${preview ? "preview" : "download"}`, { headers: authHeaders() })
  if (preview && !response.ok) response = await fetch(`/api/v1/files/${fileId}/download`, { headers: authHeaders() })
  if (!response.ok) throw new Error(response.status === 403 ? "无权访问该文件" : "文件下载失败")
  return response.blob()
}

export const fileApi = {
  list: (keyword = "", type: "all" | "image" | "video" | "audio" | "other" = "all") => httpClient.get<FileAssetDTO[]>("/files", { query: { keyword, type } }),
  stats: () => httpClient.get<{ totalBytes: number; fileCount: number; byType: Record<string, number> }>("/files/stats"),
  remove: (fileId: string) => httpClient.delete<{ deleted: true }>(`/files/${fileId}`),
  access: (fileId: string, action: "preview" | "download") => httpClient.post<{ url: string; expiresInSeconds: number }>(`/files/${fileId}/access`, { action }),
  createUpload: (input: { fileName: string; mimeType: string; fileSize: number; chunkSize?: number }) => httpClient.post<UploadSessionDTO>("/uploads", input),
  getUpload: (uploadId: string) => httpClient.get<UploadSessionDTO>(`/uploads/${uploadId}`),
  uploadChunk: (uploadId: string, index: number, chunk: Blob) => { const body = new FormData(); body.append("chunk", chunk); return httpClient.put<{ uploadedChunks: number[]; complete: boolean }>(`/uploads/${uploadId}/chunks/${index}`, body) },
  completeUpload: (uploadId: string, conversationId?: string) => httpClient.post<FileAssetDTO>(`/uploads/${uploadId}/complete`, { conversationId }),
  async uploadGoverned(file: File, conversationId?: string, onProgress?: (progress: number) => void) {
    if (file.size < 8 * 1024 * 1024) return fileApi.upload(file, conversationId, onProgress)
    const resumeKey = `im.upload.${file.name}.${file.size}.${file.lastModified}`
    let uploadId = localStorage.getItem(resumeKey)
    let session: UploadSessionDTO
    try { session = uploadId ? await fileApi.getUpload(uploadId) : await fileApi.createUpload({ fileName: file.name, mimeType: file.type || "application/octet-stream", fileSize: file.size }) }
    catch { session = await fileApi.createUpload({ fileName: file.name, mimeType: file.type || "application/octet-stream", fileSize: file.size }) }
    uploadId = session.id; localStorage.setItem(resumeKey, uploadId)
    const uploaded = new Set(session.uploadedChunks)
    const total = Math.ceil(file.size / session.chunkSize)
    for (let index = 0; index < total; index += 1) {
      if (!uploaded.has(index)) await fileApi.uploadChunk(uploadId, index, file.slice(index * session.chunkSize, Math.min(file.size, (index + 1) * session.chunkSize)))
      onProgress?.(Math.round(((index + 1) / total) * 100))
    }
    const result = await fileApi.completeUpload(uploadId, conversationId)
    localStorage.removeItem(resumeKey)
    return result
  },
  upload(file: File, conversationId?: string, onProgress?: (progress: number) => void) {
    return new Promise<FileAssetDTO>((resolve, reject) => {
      const body = new FormData()
      body.append("file", file)
      if (conversationId) body.append("conversationId", conversationId)
      const request = new XMLHttpRequest()
      request.open("POST", "/api/v1/files")
      const token = browserTokenStorage.getAccessToken()
      if (token) request.setRequestHeader("Authorization", `Bearer ${token}`)
      request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100)) }
      request.onerror = () => reject(new Error("文件上传失败，请检查网络连接"))
      request.onload = () => {
        try {
          const payload = JSON.parse(request.responseText) as ApiSuccess<FileAssetDTO> & { error?: { message?: string } }
          if (request.status < 200 || request.status >= 300) return reject(new Error(payload.error?.message || "文件上传失败"))
          resolve(payload.data)
        } catch { reject(new Error("文件上传响应格式无效")) }
      }
      request.send(body)
    })
  },
  async blob(fileId: string, preview = false) {
    return fetchFileBlob(fileId, preview)
  },
  async download(fileId: string, fileName: string) {
    const { url } = await fileApi.access(fileId, "download")
    const link = document.createElement("a")
    link.href = url
    link.download = fileName
    link.style.display = "none"
    document.body.appendChild(link)
    link.click()
    link.remove()
  },
  ocr: (fileId: string) => httpClient.post<{ available: boolean; text: string; message: string }>(`/files/${fileId}/ocr`),
}
