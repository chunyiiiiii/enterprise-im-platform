import { useState } from "react"
import { ChevronDown, ChevronRight, Folder, Pencil, Trash2 } from "lucide-react"
import type { DepartmentTreeNodeDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function DepartmentTree({
  departments,
  selectedId,
  editable,
  onSelect,
  onEdit,
  onDelete,
}: {
  departments: DepartmentTreeNodeDTO[]
  selectedId?: string
  editable: boolean
  onSelect: (department: DepartmentTreeNodeDTO) => void
  onEdit: (department: DepartmentTreeNodeDTO) => void
  onDelete: (department: DepartmentTreeNodeDTO) => void
}) {
  if (departments.length === 0) return <div className="p-6 text-center text-sm text-muted-foreground">暂无部门</div>
  return <div>{departments.map((department) => <DepartmentBranch key={department.id} department={department} level={0} selectedId={selectedId} editable={editable} onSelect={onSelect} onEdit={onEdit} onDelete={onDelete} />)}</div>
}

function DepartmentBranch({ department, level, selectedId, editable, onSelect, onEdit, onDelete }: {
  department: DepartmentTreeNodeDTO
  level: number
  selectedId?: string
  editable: boolean
  onSelect: (department: DepartmentTreeNodeDTO) => void
  onEdit: (department: DepartmentTreeNodeDTO) => void
  onDelete: (department: DepartmentTreeNodeDTO) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = department.children.length > 0
  return (
    <div>
      <div className={cn("group flex items-center gap-1 rounded-md py-1.5 pr-2 hover:bg-muted", selectedId === department.id && "bg-primary/10 text-primary")} style={{ paddingLeft: `${8 + level * 16}px` }}>
        <button className="p-1" disabled={!hasChildren} onClick={() => setExpanded((value) => !value)}>{hasChildren ? expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" /> : <span className="block h-4 w-4" />}</button>
        <button className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" onClick={() => onSelect(department)}><Folder className="h-4 w-4 shrink-0" /><span className="truncate">{department.name}</span><span className="ml-auto text-xs text-muted-foreground">{department.memberCount}</span></button>
        {editable && (
          <div className="flex shrink-0 gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              title={`修改部门：${department.name}`}
              onClick={() => onEdit(department)}
            >
              <Pencil className="mr-1 h-3.5 w-3.5" />
              修改
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-destructive"
              title={`删除部门：${department.name}`}
              onClick={() => onDelete(department)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              删除
            </Button>
          </div>
        )}
      </div>
      {expanded && department.children.map((child) => <DepartmentBranch key={child.id} department={child} level={level + 1} selectedId={selectedId} editable={editable} onSelect={onSelect} onEdit={onEdit} onDelete={onDelete} />)}
    </div>
  )
}
