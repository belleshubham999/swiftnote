import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, Save, Trash2, Download, Copy, RotateCcw, Minus, Plus } from 'lucide-react'
import { whiteboardService } from '../services/whiteboardDB'

const TOOL_COLORS = ['#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF', '#FFA500']
const DEFAULT_BRUSH_SIZE = 3

export default function WhiteboardEditor({ whiteboardId, onClose }) {
  const canvasRef = useRef(null)
  const [whiteboard, setWhiteboard] = useState(null)
  const [title, setTitle] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [color, setColor] = useState('#000000')
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE)
  const [isDrawing, setIsDrawing] = useState(false)
  const [lastX, setLastX] = useState(0)
  const [lastY, setLastY] = useState(0)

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
            if (loaded.content) {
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

  // Initialize canvas - always use desktop size, mobile scrolls to reveal
  useEffect(() => {
    if (!isLoading && canvasRef.current) {
      const canvas = canvasRef.current
      
      // Always use desktop dimensions (1200x800)
      canvas.width = 1200
      canvas.height = 800
      
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }, [isLoading])

  const startDrawing = (e) => {
    // Disable drawing on mobile
    if (window.innerWidth < 768) return
    
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    
    let offsetX, offsetY
    if (e.touches) {
      const touch = e.touches[0]
      offsetX = touch.clientX - rect.left
      offsetY = touch.clientY - rect.top
    } else {
      offsetX = e.clientX - rect.left
      offsetY = e.clientY - rect.top
    }
    
    setIsDrawing(true)
    setLastX(offsetX)
    setLastY(offsetY)
  }

  const draw = (e) => {
    if (!isDrawing) return

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    
    // Handle both mouse and touch events
    let offsetX, offsetY
    if (e.touches) {
      // Touch event
      e.preventDefault()
      const touch = e.touches[0]
      offsetX = touch.clientX - rect.left
      offsetY = touch.clientY - rect.top
    } else {
      // Mouse event
      offsetX = e.clientX - rect.left
      offsetY = e.clientY - rect.top
    }

    const ctx = canvas.getContext('2d')
    ctx.strokeStyle = color
    ctx.lineWidth = brushSize
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.moveTo(lastX, lastY)
    ctx.lineTo(offsetX, offsetY)
    ctx.stroke()

    setLastX(offsetX)
    setLastY(offsetY)
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }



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

  const isMobile = window.innerWidth < 768

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  // Mobile view - read only with scrolling
  if (isMobile) {
    return (
      <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-gray-900">
        {/* Mobile header only */}
        <div className="flex items-center gap-2 p-3 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex-shrink-0"
            title="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-semibold min-w-0 flex-1 truncate">{title}</h2>
        </div>

        {/* Mobile canvas - scrollable, read-only */}
        <div className="flex-1 overflow-auto bg-gray-100 dark:bg-gray-900">
          <div className="inline-flex items-center justify-center min-w-full min-h-full p-2">
            <canvas
              ref={canvasRef}
              className="border-2 border-gray-300 dark:border-gray-700 bg-white"
              style={{ display: 'block' }}
            />
          </div>
        </div>
      </div>
    )
  }

  // Desktop view - full editor
  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 sm:gap-4 p-2 sm:p-4 border-b border-gray-200 dark:border-gray-800 flex-wrap overflow-x-auto bg-white dark:bg-gray-900">
        <button
          onClick={onClose}
          className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex-shrink-0"
          title="Back"
        >
          <ArrowLeft className="w-4 sm:w-5 h-4 sm:h-5" />
        </button>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="text-sm sm:text-lg font-semibold bg-transparent border-none focus:outline-none min-w-0 flex-1"
        />

        {/* Color Picker */}
        <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
          {TOOL_COLORS.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-4 h-4 sm:w-6 sm:h-6 rounded flex-shrink-0 ${color === c ? 'ring-2 ring-primary-600' : ''}`}
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>

        {/* Brush Size */}
        <div className="flex items-center gap-1 border-l border-gray-300 dark:border-gray-700 pl-1.5 ml-1.5 flex-shrink-0">
          <button
            onClick={() => setBrushSize(Math.max(1, brushSize - 1))}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
          >
            <Minus className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
          <span className="text-xs font-mono w-6 text-center">{brushSize}</span>
          <button
            onClick={() => setBrushSize(Math.min(20, brushSize + 1))}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
          >
            <Plus className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1 border-l border-gray-300 dark:border-gray-700 pl-1.5 ml-1.5 flex-shrink-0">
          <button
            onClick={clearCanvas}
            className="p-1 sm:p-2 hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 rounded"
            title="Clear"
          >
            <RotateCcw className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
          <button
            onClick={downloadWhiteboard}
            className="p-1 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
            title="Download"
          >
            <Download className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
          <button
            onClick={duplicateWhiteboard}
            className="p-1 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
            title="Duplicate"
          >
            <Copy className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
          <button
            onClick={saveWhiteboard}
            className="p-1 sm:p-2 hover:bg-green-100 dark:hover:bg-green-900/20 text-green-600 dark:text-green-400 rounded"
            title="Save"
          >
            <Save className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this whiteboard?')) {
                whiteboardService.delete(whiteboard.id)
                onClose()
              }
            }}
            className="p-1 sm:p-2 hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 rounded"
            title="Delete"
          >
            <Trash2 className="w-3 sm:w-4 h-3 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Canvas - Responsive */}
      <div className="flex-1 bg-gray-100 dark:bg-gray-900 overflow-hidden flex items-center justify-center p-4 sm:p-4">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="border-2 border-gray-300 dark:border-gray-700 bg-white cursor-crosshair shadow-lg"
          style={{ display: 'block', touchAction: 'none' }}
        />
      </div>
    </div>
  )
}
