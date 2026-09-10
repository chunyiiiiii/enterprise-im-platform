export default function ModulePlaceholderPage({ title, description }: { title: string; description: string }) {
  return <div className="flex min-h-[60vh] items-center justify-center"><div className="max-w-lg rounded-xl border bg-card p-8 text-center shadow-sm"><h2 className="text-xl font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></div></div>
}
