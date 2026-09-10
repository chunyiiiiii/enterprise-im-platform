import { useEffect, useState } from "react"
import { fileApi } from "@/services/file-api"

export function VideoMessage({ fileId, url }: { fileId?: string; url?: string }) {
  const [source, setSource] = useState<{ url: string; type?: string } | null>(!fileId && url ? { url } : null)
  const [loading, setLoading] = useState(Boolean(fileId))
  const [decodeError, setDecodeError] = useState(false)
  useEffect(() => {
    if (!fileId) return
    let active = true
    void fileApi.access(fileId, "preview").then(({ url: mediaUrl }) => { if (active) { setDecodeError(false); setSource({ url: mediaUrl, type: "video/mp4" }) } }).catch(() => setSource(null)).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [fileId])
  if (loading) return <div className="flex h-36 w-64 flex-col items-center justify-center bg-black px-4 text-center text-sm text-white/70"><span className="mb-2 h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />正在加载视频，较大文件需要一些时间…</div>
  if (!source) return <div className="flex h-36 w-64 flex-col items-center justify-center gap-2 bg-black p-4 text-center text-sm text-white/70"><span>视频加载失败</span>{fileId && <span className="text-xs">可右键该消息下载视频</span>}</div>
  return <div className="max-w-sm space-y-2"><video controls playsInline preload="auto" className="max-h-72 max-w-full rounded-lg bg-black" onLoadedData={() => setDecodeError(false)} onError={() => setDecodeError(true)}><source src={source.url} type={source.type} /></video>{decodeError && <p className="text-xs text-muted-foreground">浏览器无法解码此视频，可右键消息下载后使用本地播放器打开。</p>}</div>
}
