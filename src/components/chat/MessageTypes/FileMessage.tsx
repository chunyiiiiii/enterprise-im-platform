import { FileText, Download, Loader2, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useState } from "react"
import { fileApi } from "@/services/file-api"

function formatSize(bytes: number = 0) {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
}

function requiresWarning(fileName: string) { return /\.(zip|rar|7z|docx?|xlsx?|pptx?)$/i.test(fileName) }

export function FileMessage({ fileId, name = "未知文件", size = 0, url }: { fileId?: string, name?: string, size?: number, url?: string, isMe: boolean }) {
  const [downloading, setDownloading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [preview, setPreview] = useState<{ url: string; error: string } | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  const isPdf = /\.pdf$/i.test(name)

  const handlePreview = async () => {
    if (!fileId) return
    setPreviewLoading(true)
    try {
      const { url: previewUrl } = await fileApi.access(fileId, "preview")
      setPreview({ url: previewUrl, error: "" })
    } catch (error) { setPreview({ url: "", error: error instanceof Error ? error.message : "该文件无法预览" }) }
    finally { setPreviewLoading(false) }
  }

  const handleDownload = async () => {
    if (requiresWarning(name) && !window.confirm("该文件不能在网页内安全预览。仅在确认来源可信时下载并打开，是否继续？")) return
    if (fileId || url) {
      setDownloading(true)
      setProgress(25)
      try {
        if (fileId) {
          await fileApi.download(fileId, name)
        } else if (url) {
          const link = document.createElement('a')
          link.href = url
          link.download = name
          link.click()
        }
        setProgress(100)
      } finally {
        setDownloading(false)
      }
    }
  }

  return (
    <>
      <div className={`flex items-center gap-3 p-1 min-w-[200px]`}>
        <div className={`p-3 rounded-lg bg-secondary/50`}>
          <FileText className="h-8 w-8" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate max-w-[150px]">{name}</p>
          <div className="flex items-center gap-2">
            <p className="text-xs opacity-70">{formatSize(size)}</p>
            {downloading && <p className="text-xs text-primary">{progress}%</p>}
          </div>
        </div>
        {isPdf && fileId && (
          <Button variant="ghost" size="icon" className="h-8 w-8" title="预览 PDF" onClick={() => void handlePreview()} disabled={previewLoading}>
            {previewLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
          </Button>
        )}
        {(fileId || url) && (
          <Button variant="ghost" size="icon" className="h-8 w-8" title="下载" onClick={handleDownload} disabled={downloading}>
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className="flex h-[85vh] max-w-4xl flex-col">
          <DialogHeader><DialogTitle>预览：{name}</DialogTitle></DialogHeader>
          <div className="min-h-0 flex-1 overflow-hidden rounded bg-muted/50">
            {preview?.error ? <div className="flex h-full items-center justify-center p-6 text-sm text-destructive">{preview.error}，请下载后查看</div> : preview?.url ? <iframe title={name} src={preview.url} className="h-full w-full bg-white" /> : <div className="flex h-full items-center justify-center text-sm text-muted-foreground">加载中…</div>}
          </div>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => void handleDownload()} disabled={downloading}>下载</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}