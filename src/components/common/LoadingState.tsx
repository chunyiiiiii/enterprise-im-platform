import { Loader2 } from "lucide-react"
export function LoadingState({ label = "正在加载…" }: { label?: string }) { return <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite"><Loader2 className="h-5 w-5 animate-spin" />{label}</div> }
