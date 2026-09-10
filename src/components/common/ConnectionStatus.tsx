import { useSyncExternalStore } from "react"
import { WifiOff } from "lucide-react"
import { socketService } from "@/services/socket"
export function ConnectionStatus() { const state = useSyncExternalStore(socketService.subscribeConnectionState, socketService.getConnectionState); if (state === "connected") return null; return <div className="absolute inset-x-0 top-0 z-50 flex justify-center pointer-events-none"><div className={`flex items-center gap-1 rounded-b px-3 py-1 text-xs shadow ${state === "connecting" ? "bg-amber-100 text-amber-900" : "bg-destructive text-destructive-foreground"}`}><WifiOff className="h-3 w-3" />{state === "connecting" ? "正在重新连接…" : "连接已断开，消息将在恢复后同步"}</div></div> }
