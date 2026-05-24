import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, Save, Trash2, Download, Copy, RotateCcw, Minus, Plus } from 'lucide-react'
import { whiteboardService } from '../services/whiteboardDB'

const TOOL_COLORS = ['#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF', '#FFA500']
const DEFAULT_BRUSH_SIZE = 3

export default function WhiteboardEditorMobile({ whiteboardId, onClose }) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [whiteboard, setWhiteboard] = useState(null)
  const [title, setTitle] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [color, setColor] = useState('#000000')
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE)

  // Drawing state - NOT in React state to avoid re-renders
  const drawingState = useRef({
    isDrawing: false,
    lastX: 0,
    lastY: 0
  })

  // Load whiteboard
  useEffect(() => {
    async function loadWhiteboard() {
      try {
        const loaded = await whiteboardService.get(whiteboardId)
        if (loaded) {
          setWhiteboard(loaded)
          setTitle(loaded.title)
          
          // Load canvas image if exists
          setTimeout(() => {
            if (loaded.content && canvasRef.current) {
              const img = new Image()
              img.onload = () => {
                const canvas = canvasRef.current
                const ctx = canvas.getContext('2d')
                ctx.drawImage(img, 0, 0)
              }
              img.src = loaded.content
            }
          }, 100)
        }
      } catch (err) {
        console.error('Failed to load whiteboard:', err)
      } finally {
        setIsLoading(false)
      }
    }
    
    loadWhiteboard()
  }, [whiteboardId])

  // Setup canvas once on load - scale to fit screen without scrolling
  useEffect(() => {
    if (!isLoading && canvasRef.current && containerRef.current) {
      const canvas = canvasRef.current
      const container = containerRef.current
      
      // Fit canvas to screen maintaining aspect ratio
      const aspectRatio = 1200 / 800
      const maxWidth = container.clientWidth
      const maxHeight = container.clientHeight
      
      let canvasWidth, canvasHeight
      if (maxWidth / maxHeight > aspectRatio) {
        // Height is limiting
        canvasHeight = maxHeight
        canvasWidth = maxHeight * aspectRatio
      } else {
        // Width is limiting
        canvasWidth = maxWidth
        canvasHeight = maxWidth / aspectRatio
      }
      
      canvas.width = canvasWidth
      canvas.height = canvasHeight
      
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }, [isLoading])

  // Touch handlers
  const handleTouchStart = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const touch = e.touches[0]
    
    drawingState.current.isDrawing = true
    drawingState.current.lastX = touch.clientX - rect.left
    drawingState.current.lastY = touch.clientY - rect.top
  }

  const handleTouchMove = (e) => {
    if (!drawingState.current.isDrawing) return
    e.preventDefault()

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const touch = e.touches[0]
    
    const offsetX = touch.clientX - rect.left
    const offsetY = touch.clientY - rect.top
    
    const ctx = canvas.getContext('2d')
    ctx.strokeStyle = color
    ctx.lineWidth = brushSize
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.moveTo(drawingState.current.lastX, drawingState.current.lastY)
    ctx.lineTo(offsetX, offsetY)
    ctx.stroke()

    drawingState.current.lastX = offsetX
    drawingState.current.lastY = offsetY
  }

  const handleTouchEnd = () => {
    drawingState.current.isDrawing = false
  }

  // Add non-passive listener for touchmove
  useEffect(() => {
    if (canvasRef.current && !isLoading) {
      const canvas = canvasRef.current
      canvas.addEventListener('touchmove', handleTouchMove, { passive: false })
      
      return () => {
        canvas.removeEventListener('touchmove', handleTouchMove)
      }
    }
  }, [color, brushSize, isLoading])

  async function saveWhiteboard() {
    if (!whiteboard) return
    const canvas = canvasRef.current
    const imageData = canvas.toDataURL('image/png')
    await whiteboardService.save(whiteboard.id, imageData, title)
    alert('Whiteboard saved!')
  }

  async function clearCanvas() {
    if (confirm('Clear the whiteboard? This cannot be undone.')) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }

  function downloadWhiteboard() {
    const canvas = canvasRef.current
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `${title || 'whiteboard'}.png`
    link.click()
  }

  function duplicateWhiteboard() {
    const canvas = canvasRef.current
    const imageData = canvas.toDataURL('image/png')
    whiteboardService.create(`${title} (Copy)`).then(newWb => {
      whiteboardService.save(newWb.id, imageData, newWb.title)
      alert('Whiteboard duplicated!')
      onClose()
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-black">
      {/* Mobile Toolbar - Compact and touch-friendly */}
      <div className="flex items-center gap-2 p-2 border-b border-gray-700 bg-gray-950 overflow-x-auto flex-nowrap">
        <button
          onClick={onClose}
          className="p-2 active:bg-gray-800 rounded flex-shrink-0"
          title="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="text-sm font-semibold bg-gray-800 text-white border border-gray-700 rounded px-2 py-1 min-w-0 flex-1"
        />

        {/* Color Picker - Horizontal scrollable */}
        <div className="flex gap-1 flex-shrink-0">
          {TOOL_COLORS.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-5 h-5 rounded flex-shrink-0 active:scale-110 transition-transform ${color === c ? 'ring-2 ring-white' : 'ring-1 ring-gray-600'}`}
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>

        {/* Brush Size */}
        <div className="flex items-center gap-0.5 border-l border-gray-700 pl-1.5 flex-shrink-0">
          <button
            onClick={() => setBrushSize(Math.max(1, brushSize - 1))}
            className="p-1 active:bg-gray-800 rounded"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono w-5 text-center">{brushSize}</span>
          <button
            onClick={() => setBrushSize(Math.min(20, brushSize + 1))}
            className="p-1 active:bg-gray-800 rounded"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Actions - Icon buttons only for mobile */}
        <div className="flex gap-0.5 border-l border-gray-700 pl-1.5 flex-shrink-0">
          <button
            onClick={clearCanvas}
            className="p-2 active:bg-red-900/50 text-red-400 rounded"
            title="Clear"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={downloadWhiteboard}
            className="p-2 active:bg-gray-800 rounded"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={duplicateWhiteboard}
            className="p-2 active:bg-gray-800 rounded"
            title="Duplicate"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={saveWhiteboard}
            className="p-2 active:bg-green-900/50 text-green-400 rounded"
            title="Save"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this whiteboard?')) {
                whiteboardService.delete(whiteboard.id)
                onClose()
              }
            }}
            className="p-2 active:bg-red-900/50 text-red-400 rounded"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Canvas - Fits entire screen, no scrolling */}
      <div
        ref={containerRef}
        className="flex-1 w-full h-full overflow-hidden flex items-center justify-center"
      >
        <canvas
          ref={canvasRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="bg-white cursor-crosshair"
          style={{ display: 'block', touchAction: 'none' }}
        />
      </div>
    </div>
  )
}
