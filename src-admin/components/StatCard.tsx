import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function StatCard({ label, value, hint, icon: Icon, className }: { label: string; value: string | number; hint?: string; icon?: LucideIcon; className?: string }) {
  return <div className={cn("rounded-xl border bg-card p-5 shadow-sm", className)}><div className="flex items-start justify-between"><div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>{Icon && <div className="rounded-lg bg-primary/10 p-2.5 text-primary"><Icon className="h-5 w-5" /></div>}</div></div>
}
