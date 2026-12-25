import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react"
import type { ForwardedRef } from "react"
import { 
  Smile, 
  Mic, 
  Send, 
  Image as ImageIcon, 
  Plus, 
  Keyboard,
  Camera,
  FileText,
  User as UserIcon,
  MapPin,
  X,
  Scissors,
  Video as VideoIcon
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ImageEditor } from "@/components/common/ImageEditor"
import { cn } from "@/lib/utils"
import { fileApi } from "@/services/file-api"
import { ContactSelector } from "@/components/common/ContactSelector"

import type { LucideIcon } from "lucide-react"
import type { Group, Message, MessagePayload, User } from "@/types"

interface ChatInputProps {
  conversationId: string
  onSendMessage: (content: string, type: "text" | "image" | "file" | "voice" | "video" | "card" | "record", extra?: MessagePayload) => void
  replyingTo?: Message | null
  onCancelReply?: () => void
  editingMessage?: Message | null
  onUpdateMessage?: (messageId: string, content: string) => void
  onCancelEdit?: () => void
  mentionUsers?: { id: string, name: string, avatar: string }[]
  onTyping?: (isTyping: boolean) => void
  defaultMessage?: string
  onMessageChange?: (message: string) => void
  onScreenshot?: () => void
  enterToSend?: boolean
}

export type ChatInputRef = {
  focus: () => void
  insertText: (text: string) => void
}

export const ChatInput = forwardRef(({ 
    conversationId,
    onSendMessage, 
    replyingTo, 
    onCancelReply,
    editingMessage,
    onUpdateMessage,
    onCancelEdit,
    mentionUsers = [],
    onTyping,
    defaultMessage = "",
    onMessageChange,
    onScreenshot,
    enterToSend = true
}: ChatInputProps, ref: ForwardedRef<ChatInputRef>) => {
  const [message, setMessage] = useState(defaultMessage)
  const [mode, setMode] = useState<'text' | 'voice'>('text')

  useEffect(() => {
    setMessage(defaultMessage)
  }, [defaultMessage])

  const [isRecording, setIsRecording] = useState(false)
  const [recordDuration, setRecordDuration] = useState(0)
  const [showMore, setShowMore] = useState(false)
  const [imageEditorOpen, setImageEditorOpen] = useState(false)
  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null)
  const [selectedImageName, setSelectedImageName] = useState("image.jpg")
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState("")
  const [mentionOpen, setMentionOpen] = useState(false)
  const [cardSelectorOpen, setCardSelectorOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const recordDurationRef = useRef(0)
  const recordingStartingRef = useRef(false)
  const recordingPointerHeldRef = useRef(false)
  const recordingStartedAtRef = useRef(0)
  const recordingSessionRef = useRef(0)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    insertText: (text: string) => {
        setMessage(prev => prev + text)
        inputRef.current?.focus()
    }
  }))

  // Mock emojis
  const emojis = ["😀", "😂", "🥰", "😎", "🤔", "😅", "😭", "👍", "🙏", "ok", "👋", "🎉", "🔥", "💔", "👻", "👀", "💩", "💪", "🤝", "🥳"]

  const handleSend = () => {
    if (!message.trim()) return
    
    if (editingMessage && onUpdateMessage) {
        onUpdateMessage(editingMessage.id, message)
    } else {
        onSendMessage(message, "text", replyingTo ? { quoteId: replyingTo.id } : undefined)
    }
    setMessage("")
    if (!editingMessage) {
      onMessageChange?.("")
    }
    onCancelReply?.()
    onCancelEdit?.()
    onTyping?.(false)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    inputRef.current?.focus()
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVal = e.target.value
      setMessage(newVal)
      if (!editingMessage) {
          onMessageChange?.(newVal)
      }
      if (newVal.endsWith('@')) {
          setMentionOpen(true)
      } else {
          setMentionOpen(false)
      }

      // Typing indicator logic
      onTyping?.(true)
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = setTimeout(() => {
          onTyping?.(false)
      }, 8000) // 8 seconds timeout
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && enterToSend) {
      e.preventDefault()
      handleSend()
    }
    
    // Simple mention trigger: if @ is pressed
    if (e.key === '@') {
        setMentionOpen(true)
    }
  }

  const handleMentionSelect = (user: { id: string, name: string }) => {
    const base = message.endsWith("@") ? message.slice(0, -1) : message
    const next = `${base}@${user.name} `
    setMessage(next)
    if (!editingMessage) onMessageChange?.(next)
    setMentionOpen(false)
    inputRef.current?.focus()
  }

  // Focus input when replying or editing
  useEffect(() => {
    if (replyingTo) {
      inputRef.current?.focus()
    }
  }, [replyingTo])

  useEffect(() => {
    if (editingMessage) {
      setMessage(editingMessage.content)
      setMode('text')
      inputRef.current?.focus()
    }
  }, [editingMessage])

  // Voice Logic
  const startRecording = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    if (recordingStartingRef.current || (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive")) return
    recordingPointerHeldRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setUploadError("当前浏览器不支持录音"); return }
    recordingStartingRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!recordingPointerHeldRef.current) { stream.getTracks().forEach((track) => track.stop()); return }
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      const sessionId = recordingSessionRef.current + 1
      recordingSessionRef.current = sessionId
      mediaStreamRef.current = stream
      mediaRecorderRef.current = recorder
      recordedChunksRef.current = chunks
      recordDurationRef.current = 0
      recordingStartedAtRef.current = Date.now()
      setRecordDuration(0)
      setIsRecording(true)
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        const duration = Math.min(60, Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000)))
        void finishRecording(recorder.mimeType || "audio/webm", chunks, duration, stream, sessionId)
      }
      recorder.start(250)
      timerRef.current = setInterval(() => {
        const duration = Math.min(60, Math.floor((Date.now() - recordingStartedAtRef.current) / 1000))
        recordDurationRef.current = duration
        setRecordDuration(duration)
        if (duration >= 60 && recorder.state !== "inactive") recorder.stop()
      }, 250)
    } catch { setUploadError("无法使用麦克风，请检查浏览器权限") }
    finally { recordingStartingRef.current = false }
  }

  const handleStopRecording = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    recordingPointerHeldRef.current = false
    stopRecording()
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current
    if (!recorder || recorder.state === "inactive") return
    recorder.stop()
  }

  const finishRecording = async (mimeType: string, chunks: Blob[], duration: number, stream: MediaStream, sessionId: number) => {
    if (sessionId !== recordingSessionRef.current) return
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    mediaRecorderRef.current = null
    mediaStreamRef.current = null
    setIsRecording(false)
    stream.getTracks().forEach((track) => track.stop())
    if (duration < 1 || chunks.length === 0) { setUploadError("录制时间太短"); return }
    const extension = mimeType.includes("ogg") ? "ogg" : mimeType.includes("mp4") ? "m4a" : "webm"
    const file = new File(chunks, `voice-${Date.now()}.${extension}`, { type: mimeType })
    try {
      const asset = await fileApi.uploadGoverned(file, conversationId, setUploadProgress)
      onSendMessage(`语音消息 (${duration}s)`, "voice", { fileId: asset.id, fileName: asset.name, fileSize: asset.size, voiceDuration: duration })
    } catch (error) { setUploadError(error instanceof Error ? error.message : "语音上传失败") }
    finally { setUploadProgress(null) }
  }

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current)
    recordingSessionRef.current += 1
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== "inactive") recorder.stop()
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  // File/Image handlers
  const handleFileSelect = (type: 'image' | 'file' | 'video') => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : '*'
    if (type === 'image') {
        input.multiple = true
    }

    input.onchange = async (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files && files.length > 0) {
        if (type === 'image') {
          if (files.length === 1) {
             const url = URL.createObjectURL(files[0])
             setSelectedImageName(files[0].name)
             setSelectedImageSrc(url)
             setImageEditorOpen(true)
          } else {
             // Limit to 9 images
             const count = Math.min(files.length, 9)
             if (files.length > 9) {
                 // In a real app, use toast
                 alert("最多只能发送9张图片")
             }
             
             for (const file of Array.from(files).slice(0, count)) {
               try {
                 setUploadError("")
                 const asset = await fileApi.uploadGoverned(file, conversationId, setUploadProgress)
                 onSendMessage(file.name, "image", { fileId: asset.id, fileName: asset.name, fileSize: asset.size, fileUrl: URL.createObjectURL(file) })
               } catch (error) { setUploadError(error instanceof Error ? error.message : "图片上传失败") }
             }
             setUploadProgress(null)
          }
        } else {
          const file = files[0]
          try {
            setUploadError("")
            const asset = await fileApi.uploadGoverned(file, conversationId, setUploadProgress)
            onSendMessage(file.name, type === "video" ? "video" : "file", { fileId: asset.id, fileName: asset.name, fileSize: asset.size, fileUrl: type === "video" ? URL.createObjectURL(file) : asset.downloadUrl ?? undefined })
          } catch (error) { setUploadError(error instanceof Error ? error.message : "文件上传失败") }
          finally { setUploadProgress(null) }
        }
      }
    }
    input.click()
  }

  const handleEditorSave = async (blob: Blob) => {
    const file = new File([blob], selectedImageName.replace(/\.[^.]+$/, "") + "-edited.jpg", { type: blob.type || "image/jpeg" })
    const url = URL.createObjectURL(blob)
    try {
      setUploadError("")
      const asset = await fileApi.uploadGoverned(file, conversationId, setUploadProgress)
      onSendMessage(asset.name, "image", { fileId: asset.id, fileName: asset.name, fileSize: asset.size, fileUrl: url })
      setSelectedImageSrc(null)
    } catch (error) { setUploadError(error instanceof Error ? error.message : "图片上传失败") }
    finally { setUploadProgress(null) }
  }

  const handleCardSelect = () => {
    setCardSelectorOpen(true)
    setShowMore(false)
  }

  const handleCardConfirm = (selected: (User | Group)[]) => {
    const target = selected[0]
    if (!target || !("status" in target)) return
    onSendMessage(target.name, "card", { cardUserId: target.id, cardInfo: { userId: target.id, name: target.name, avatar: target.avatar, signature: target.signature } })
    setCardSelectorOpen(false)
  }

  return (
    <div className="flex flex-col border-t bg-background relative z-20">
      {uploadProgress !== null && <div className="border-b px-3 py-2 text-xs text-muted-foreground"><div className="mb-1 flex justify-between"><span>正在上传</span><span>{uploadProgress}%</span></div><div className="h-1 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${uploadProgress}%` }} /></div></div>}
      {uploadError && <div className="border-b bg-destructive/10 px-3 py-2 text-xs text-destructive">{uploadError}</div>}
      {editingMessage && (
        <div className="bg-muted/50 px-4 py-2 flex items-center justify-between border-b text-sm">
          <div className="flex items-center gap-2 text-muted-foreground truncate">
            <span className="font-medium text-primary">编辑:</span>
            <span className="truncate max-w-[200px]">{editingMessage.content}</span>
          </div>
          <Button variant="ghost" size="icon" className="h-6 w-6 hover:bg-muted" onClick={() => {
              setMessage("")
              onCancelEdit?.()
          }}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      
      {replyingTo && !editingMessage && (
        <div className="bg-muted/50 px-4 py-2 flex items-center justify-between border-b text-sm">
          <div className="flex items-center gap-2 text-muted-foreground truncate">
            <span className="font-medium text-primary">回复:</span>
            <span className="truncate max-w-[200px]">{replyingTo.content}</span>
          </div>
          <Button variant="ghost" size="icon" className="h-6 w-6 hover:bg-muted" onClick={onCancelReply}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Recording Overlay */}
      {isRecording && (
        <div className="pointer-events-none fixed inset-0 bg-black/50 z-50 flex flex-col items-center justify-center text-white select-none">
           <div className="bg-primary p-8 rounded-full animate-pulse mb-4">
             <Mic className="h-12 w-12" />
           </div>
           <p className="text-lg font-medium">正在录音... {recordDuration}s</p>
           <p className="text-sm opacity-70 mt-2">松手发送，上滑取消</p>
        </div>
      )}

      <div className="flex items-end gap-2 p-3 pb-safe">
        <Button 
          variant="ghost" 
          size="icon" 
          className="shrink-0 text-muted-foreground mb-0.5" 
          onClick={() => setMode(mode === 'text' ? 'voice' : 'text')}
        >
          {mode === 'text' ? <Mic className="h-6 w-6" /> : <Keyboard className="h-6 w-6" />}
        </Button>
        
        <div className="flex-1 min-h-[40px] flex items-center">
          <Popover open={mentionOpen} onOpenChange={setMentionOpen}>
            <PopoverTrigger asChild>
                <span className="hidden">@</span>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-0" align="start" side="top">
                <div className="p-2 border-b text-xs font-medium text-muted-foreground">
                    选择提醒的人
                </div>
                <div className="max-h-48 overflow-y-auto">
                    {mentionUsers.map(user => (
                        <div 
                            key={user.id} 
                            className="flex items-center gap-2 p-2 hover:bg-muted/50 cursor-pointer text-sm"
                            onClick={() => handleMentionSelect(user)}
                        >
                            <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] overflow-hidden">
                                {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover" /> : user.name[0]}
                            </div>
                            <span>{user.name}</span>
                        </div>
                    ))}
                    {mentionUsers.length === 0 && (
                        <div className="p-4 text-center text-xs text-muted-foreground">无成员</div>
                    )}
                </div>
            </PopoverContent>
          </Popover>

          {mode === 'text' ? (
            <Input
              ref={inputRef}
              value={message}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="发送消息..."
              className="border-none bg-muted/50 focus-visible:ring-1 focus-visible:ring-primary/50 min-h-[40px] py-2"
            />
          ) : (
            <Button 
              className={cn("flex-1", isRecording && "bg-destructive text-destructive-foreground animate-pulse")}
              onPointerDown={startRecording}
              onPointerUp={handleStopRecording}
              onPointerCancel={handleStopRecording}
            >
              {isRecording ? `松开发送 (${recordDuration}s)` : "按住说话"}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1 mb-0.5">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground">
                <Smile className="h-6 w-6" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-2" align="end" side="top">
              <div className="grid grid-cols-8 gap-1 h-48 overflow-y-auto">
                {emojis.map((emoji) => (
                  <button
                    key={emoji}
                    className="text-xl hover:bg-muted rounded p-1 transition-colors"
                    onClick={() => setMessage((prev) => prev + emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" title="发送联系人名片" onClick={handleCardSelect}>
            <UserIcon className="h-5 w-5" />
          </Button>

          {message.trim() ? (
             <Button onClick={handleSend} size="icon" className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90">
               <Send className="h-4 w-4" />
             </Button>
          ) : (
            <Button 
              variant="ghost" 
              size="icon" 
              className={cn("shrink-0 text-muted-foreground", showMore && "bg-muted text-foreground")}
              onClick={() => setShowMore(!showMore)}
            >
              {showMore ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
            </Button>
          )}
        </div>
      </div>

      {/* More Panel */}
      {showMore && (
        <div className="grid grid-cols-4 gap-4 p-4 bg-muted/30 border-t animate-in slide-in-from-bottom-10 duration-200">
           <PanelItem icon={ImageIcon} label="相册" onClick={() => handleFileSelect('image')} />
           <PanelItem icon={Camera} label="拍摄" onClick={() => handleFileSelect('image')} />
           <PanelItem icon={FileText} label="文件" onClick={() => handleFileSelect('file')} />
           <PanelItem icon={VideoIcon} label="视频" onClick={() => handleFileSelect('video')} />
           <PanelItem icon={UserIcon} label="名片" onClick={handleCardSelect} />
           <PanelItem icon={MapPin} label="位置" onClick={() => alert("位置功能待实现")} />
           <PanelItem icon={Scissors} label="截屏" onClick={() => {
              onScreenshot?.()
              setShowMore(false)
           }} />
        </div>
      )}

      {selectedImageSrc && (
        <ImageEditor 
          open={imageEditorOpen}
          onOpenChange={setImageEditorOpen}
          imageSrc={selectedImageSrc}
          onSave={handleEditorSave}
        />
      )}
      {cardSelectorOpen && <ContactSelector open={cardSelectorOpen} onOpenChange={setCardSelectorOpen} onSelect={handleCardConfirm} multiSelect={false} title="选择联系人名片" />}
    </div>
  )
})

function PanelItem({ icon: Icon, label, onClick }: { icon: LucideIcon, label: string, onClick: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 cursor-pointer group" onClick={onClick}>
      <div className="w-12 h-12 bg-background rounded-xl flex items-center justify-center border shadow-sm group-hover:bg-muted transition-colors">
         <Icon className="h-6 w-6 text-muted-foreground" />
      </div>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}
