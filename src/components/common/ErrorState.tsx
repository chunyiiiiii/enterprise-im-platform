import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
export function ErrorState({ message = "加载失败，请稍后重试", onRetry }: { message?: string; onRetry?: () => void }) { return <div role="alert" className="flex min-h-48 flex-col items-center justify-center p-6 text-center"><AlertTriangle className="mb-3 h-9 w-9 text-destructive" /><p className="text-sm text-destructive">{message}</p>{onRetry && <Button className="mt-4" variant="outline" onClick={onRetry}>重新加载</Button>}</div> }
