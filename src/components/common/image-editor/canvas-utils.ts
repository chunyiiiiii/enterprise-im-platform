export interface EditorState {
  rotation: number
  brightness: number
  contrast: number
  filter: "none" | "grayscale" | "sepia" | "invert"
  crop: "original" | "square" | "4:3" | "16:9"
  text: string
  textColor: string
  textSize: number
  strokes: Array<{ color: string; width: number; points: Array<{ x: number; y: number }> }>
}

function cropRatio(crop: EditorState["crop"]) { return crop === "square" ? 1 : crop === "4:3" ? 4 / 3 : crop === "16:9" ? 16 / 9 : null }

export function drawEditedImage(canvas: HTMLCanvasElement, image: HTMLImageElement, state: EditorState) {
  const ratio = cropRatio(state.crop)
  let sx = 0; let sy = 0; let sw = image.naturalWidth; let sh = image.naturalHeight
  if (ratio && sw / sh > ratio) { sw = sh * ratio; sx = (image.naturalWidth - sw) / 2 } else if (ratio) { sh = sw / ratio; sy = (image.naturalHeight - sh) / 2 }
  const rotated = state.rotation % 180 !== 0
  canvas.width = rotated ? sh : sw; canvas.height = rotated ? sw : sh
  const context = canvas.getContext("2d"); if (!context) return
  context.save(); context.translate(canvas.width / 2, canvas.height / 2); context.rotate(state.rotation * Math.PI / 180)
  context.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%)${state.filter === "none" ? "" : ` ${state.filter}(100%)`}`
  context.drawImage(image, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh); context.restore(); context.filter = "none"
  if (state.text) { context.font = `bold ${state.textSize}px sans-serif`; context.textAlign = "center"; context.textBaseline = "middle"; context.lineWidth = Math.max(2, state.textSize / 12); context.strokeStyle = "#000"; context.fillStyle = state.textColor; context.strokeText(state.text, canvas.width / 2, canvas.height / 2); context.fillText(state.text, canvas.width / 2, canvas.height / 2) }
  state.strokes.forEach((stroke) => { if (stroke.points.length < 2) return; context.beginPath(); context.strokeStyle = stroke.color; context.lineWidth = stroke.width; context.lineCap = "round"; stroke.points.forEach((point, index) => index ? context.lineTo(point.x * canvas.width, point.y * canvas.height) : context.moveTo(point.x * canvas.width, point.y * canvas.height)); context.stroke() })
}
