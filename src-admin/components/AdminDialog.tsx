import type { FormEvent, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function AdminFormDialog({ open, title, description, children, submitting = false, submitLabel = "保存", onOpenChange, onSubmit }: { open: boolean; title: string; description?: string; children: ReactNode; submitting?: boolean; submitLabel?: string; onOpenChange: (open: boolean) => void; onSubmit: () => void | Promise<void> }) {
  const submit = (event: FormEvent) => { event.preventDefault(); void onSubmit() }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><form onSubmit={submit} className="space-y-5"><DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader><div className="space-y-4">{children}</div><DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button><Button disabled={submitting}>{submitting ? "处理中…" : submitLabel}</Button></DialogFooter></form></DialogContent></Dialog>
}

export function ConfirmDialog({ open, title, description, confirmLabel = "确认", destructive = false, submitting = false, onOpenChange, onConfirm }: { open: boolean; title: string; description: string; confirmLabel?: string; destructive?: boolean; submitting?: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void | Promise<void> }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button><Button variant={destructive ? "destructive" : "default"} disabled={submitting} onClick={() => void onConfirm()}>{submitting ? "处理中…" : confirmLabel}</Button></DialogFooter></DialogContent></Dialog>
}
