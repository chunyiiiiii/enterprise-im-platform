import { useCallback, useEffect, useRef, useState } from "react";
import { Crop, Pencil, RotateCw, Type, Undo2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { drawEditedImage, type EditorState } from "./image-editor/canvas-utils";
const initial: EditorState = { rotation: 0, brightness: 100, contrast: 100, filter: "none", crop: "original", text: "", textColor: "#ffffff", textSize: 30, strokes: [] };
const filterLabels: Record<EditorState["filter"], string> = { none: "原图", grayscale: "黑白", sepia: "复古", invert: "反色" };
const cropLabels: Record<EditorState["crop"], string> = { original: "原始比例", square: "正方形", "4:3": "4:3", "16:9": "16:9" };
export function ImageEditor({ open, onOpenChange, imageSrc, onSave }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    imageSrc: string;
    onSave: (blob: Blob) => void;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const [state, setState] = useState<EditorState>(initial);
    const [history, setHistory] = useState<EditorState[]>([]);
    const [drawing, setDrawing] = useState(false);
    const [size, setSize] = useState(0);
    const render = useCallback(() => { if (canvasRef.current && imageRef.current) {
        drawEditedImage(canvasRef.current, imageRef.current, state);
        canvasRef.current.toBlob((blob) => setSize(blob?.size ?? 0), "image/jpeg", .9);
    } }, [state]);
    useEffect(() => { if (!open || !imageSrc)
        return; const image = new Image(); image.onload = () => { imageRef.current = image; render(); }; image.src = imageSrc; }, [imageSrc, open, render]);
    useEffect(render, [render]);
    const change = (changes: Partial<EditorState>, record = true) => { if (record)
        setHistory((items) => [...items.slice(-19), state]); setState((current) => ({ ...current, ...changes })); };
    const point = (event: React.PointerEvent<HTMLCanvasElement>) => { const canvas = canvasRef.current; if (!canvas)
        return { x: 0, y: 0 }; const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }; };
    const start = (event: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing)
        return; setHistory((items) => [...items.slice(-19), state]); setState((current) => ({ ...current, strokes: [...current.strokes, { color: current.textColor, width: Math.max(3, current.textSize / 8), points: [point(event)] }] })); event.currentTarget.setPointerCapture(event.pointerId); };
    const move = (event: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing || !(event.buttons & 1))
        return; setState((current) => ({ ...current, strokes: current.strokes.map((stroke, index) => index === current.strokes.length - 1 ? { ...stroke, points: [...stroke.points, point(event)] } : stroke) })); };
    const save = () => canvasRef.current?.toBlob((blob) => { if (blob) {
        onSave(blob);
        onOpenChange(false);
    } }, "image/jpeg", .9);
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="flex h-[92vh] max-w-5xl flex-col gap-0 p-0"><div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black/90 p-4"><canvas ref={canvasRef} className={`max-h-full max-w-full object-contain ${drawing ? "cursor-crosshair" : ""}`} onPointerDown={start} onPointerMove={move}/></div><div className="border-t bg-background p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex gap-2"><Button variant="outline" size="sm" disabled={!history.length} onClick={() => { const previous = history.at(-1); if (previous) {
        setState(previous);
        setHistory((items) => items.slice(0, -1));
    } }}><Undo2 className="mr-2 h-4 w-4"/>撤销</Button><Button variant="outline" size="sm" onClick={() => { setHistory((items) => [...items, state]); setState(initial); }}>恢复原图</Button><span className="self-center text-xs text-muted-foreground">输出约 {Math.ceil(size / 1024)} KB</span></div><div className="flex gap-2"><Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button><Button onClick={save}>上传并发送</Button></div></div><Tabs defaultValue="filter"><TabsList className="grid w-full grid-cols-4"><TabsTrigger value="filter"><Wand2 className="mr-1 h-4 w-4"/>滤镜</TabsTrigger><TabsTrigger value="crop"><Crop className="mr-1 h-4 w-4"/>裁剪</TabsTrigger><TabsTrigger value="text"><Type className="mr-1 h-4 w-4"/>文字</TabsTrigger><TabsTrigger value="draw"><Pencil className="mr-1 h-4 w-4"/>涂鸦</TabsTrigger></TabsList><TabsContent value="filter" className="space-y-3"><div className="flex gap-2">{(["none", "grayscale", "sepia", "invert"] as const).map((filter) => <Button key={filter} size="sm" variant={state.filter === filter ? "default" : "outline"} onClick={() => change({ filter })}>{filterLabels[filter]}</Button>)}</div><Label>亮度 {state.brightness}%</Label><Slider value={[state.brightness]} min={20} max={180} onValueChange={([brightness]) => change({ brightness }, false)}/><Label>对比度 {state.contrast}%</Label><Slider value={[state.contrast]} min={20} max={180} onValueChange={([contrast]) => change({ contrast }, false)}/></TabsContent><TabsContent value="crop"><div className="flex flex-wrap gap-2">{(["original", "square", "4:3", "16:9"] as const).map((crop) => <Button key={crop} size="sm" variant={state.crop === crop ? "default" : "outline"} onClick={() => change({ crop })}>{cropLabels[crop]}</Button>)}<Button size="sm" variant="outline" onClick={() => change({ rotation: (state.rotation + 90) % 360 })}><RotateCw className="mr-2 h-4 w-4"/>旋转 90°</Button></div></TabsContent><TabsContent value="text"><div className="flex items-end gap-3"><span className="flex-1"><Label>文字</Label><Input value={state.text} onChange={(event) => change({ text: event.target.value }, false)}/></span><input aria-label="文字与画笔颜色" type="color" className="h-10 w-14" value={state.textColor} onChange={(event) => change({ textColor: event.target.value }, false)}/><span className="w-40"><Label>大小 {state.textSize}px</Label><Slider min={12} max={96} value={[state.textSize]} onValueChange={([textSize]) => change({ textSize }, false)}/></span></div></TabsContent><TabsContent value="draw"><div className="flex items-center gap-3"><Button variant={drawing ? "default" : "outline"} onClick={() => setDrawing((current) => !current)}>{drawing ? "完成涂鸦" : "开始涂鸦"}</Button><span className="text-sm text-muted-foreground">在图片上按住并拖动；颜色和粗细沿用文字设置。</span></div></TabsContent></Tabs></div></DialogContent></Dialog>;
}
