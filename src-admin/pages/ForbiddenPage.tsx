import { ShieldX } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"

export default function ForbiddenPage() {
  return <div className="flex min-h-[70vh] items-center justify-center"><div className="max-w-md text-center"><ShieldX className="mx-auto h-14 w-14 text-destructive" /><h1 className="mt-4 text-2xl font-semibold">无权访问此后台功能</h1><p className="mt-2 text-sm text-muted-foreground">当前账号没有页面所需权限。后台菜单会自动隐藏未授权功能。</p><div className="mt-6 flex justify-center gap-3"><Button asChild><Link to="/admin">返回后台首页</Link></Button><Button asChild variant="outline"><Link to="/">返回 Web 端</Link></Button></div></div></div>
}
