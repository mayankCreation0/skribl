import React, { useRef, useEffect, useState, useCallback } from 'react'
import { socket } from '@/socketHandler'
import { GameEvent } from '@/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Brush,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Palette,
  Circle,
} from 'lucide-react'

interface DrawingCanvasProps {
  roomId: string
  isDrawing: boolean
  className?: string
}

interface Point {
  x: number
  y: number
}

interface NormalizedPoint {
  x: number // 0-1 range
  y: number // 0-1 range
}

interface DrawData {
  points: Point[]
  color: string
  width: number
  tool: 'brush' | 'eraser'
}

interface DrawLineData {
  from: Point
  to: Point
  fromNormalized: NormalizedPoint
  toNormalized: NormalizedPoint
  color: string
  width: number
  tool: 'brush' | 'eraser'
}

const COLORS = [
  '#000000', // Black
  '#FFFFFF', // White
  '#EF4444', // Red
  '#F59E0B', // Orange
  '#EAB308', // Yellow
  '#22C55E', // Green
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#64748B', // Gray
]

const BRUSH_SIZES = [2, 4, 8, 12, 16, 24]

export default function DrawingCanvas({ roomId, isDrawing, className }: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawingNow, setIsDrawingNow] = useState(false)
  const [currentTool, setCurrentTool] = useState<'brush' | 'eraser'>('brush')
  const [currentColor, setCurrentColor] = useState('#000000')
  const [currentWidth, setCurrentWidth] = useState(4)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showBrushSizes, setShowBrushSizes] = useState(false)
  const [history, setHistory] = useState<ImageData[]>([])
  const [historyStep, setHistoryStep] = useState(-1)
  const lastPointRef = useRef<Point | null>(null)
  const currentPathRef = useRef<Point[]>([])
  const canvasDimensionsRef = useRef<{ width: number; height: number }>({ width: 800, height: 600 })

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    // Set canvas size
    const resizeCanvas = () => {
      const container = canvas.parentElement
      if (!container) return

      const rect = container.getBoundingClientRect()
      
      // Store old canvas state if resizing
      const oldImageData = canvas.width > 0 ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null
      
      canvas.width = rect.width
      canvas.height = rect.height
      
      // Store dimensions for coordinate calculations
      canvasDimensionsRef.current = { width: canvas.width, height: canvas.height }

      // Fill with white background
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      
      // Restore old state if we were resizing
      if (oldImageData) {
        ctx.putImageData(oldImageData, 0, 0)
      }

      // Save initial state
      saveToHistory()
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    // Set up drawing context
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    return () => {
      window.removeEventListener('resize', resizeCanvas)
    }
  }, [])

  // Save canvas state to history
  const saveToHistory = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    setHistory((prev) => {
      const newHistory = prev.slice(0, historyStep + 1)
      newHistory.push(imageData)
      return newHistory
    })
    setHistoryStep((prev) => prev + 1)
  }, [historyStep])

  // Undo
  const handleUndo = useCallback(() => {
    if (historyStep <= 0) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const newStep = historyStep - 1
    const imageData = history[newStep]
    ctx.putImageData(imageData, 0, 0)
    setHistoryStep(newStep)

    // Emit to other players
    socket.emit(GameEvent.DRAW, {
      roomId,
      type: 'undo',
    })
  }, [historyStep, history, roomId])

  // Redo
  const handleRedo = useCallback(() => {
    if (historyStep >= history.length - 1) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const newStep = historyStep + 1
    const imageData = history[newStep]
    ctx.putImageData(imageData, 0, 0)
    setHistoryStep(newStep)

    // Emit to other players
    socket.emit(GameEvent.DRAW, {
      roomId,
      type: 'redo',
    })
  }, [historyStep, history, roomId])

  // Clear canvas
  const handleClear = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    saveToHistory()

    // Emit to other players
    socket.emit(GameEvent.DRAW, {
      roomId,
      type: 'clear',
    })
  }, [roomId, saveToHistory])

  // Get mouse/touch position relative to canvas
  const getCanvasPoint = useCallback((e: MouseEvent | TouchEvent): Point | null => {
    const canvas = canvasRef.current
    if (!canvas) return null

    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0]?.clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0]?.clientY : e.clientY

    if (clientX === undefined || clientY === undefined) return null

    // Get actual pixel coordinates within the canvas
    const x = ((clientX - rect.left) / rect.width) * canvas.width
    const y = ((clientY - rect.top) / rect.height) * canvas.height

    return { x, y }
  }, [])

  // Draw line between two points
  const drawLine = useCallback(
    (from: Point, to: Point, color: string, width: number, tool: 'brush' | 'eraser') => {
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
      ctx.closePath()
    },
    []
  )

  // Draw path (for remote drawing)
  const drawPath = useCallback(
    (points: Point[], color: string, width: number, tool: 'brush' | 'eraser') => {
      if (points.length < 2) return

      for (let i = 1; i < points.length; i++) {
        drawLine(points[i - 1], points[i], color, width, tool)
      }
    },
    [drawLine]
  )

  // Start drawing
  const startDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing) return

      e.preventDefault()
      const point = getCanvasPoint(e.nativeEvent)
      if (!point) return

      setIsDrawingNow(true)
      lastPointRef.current = point
      currentPathRef.current = [point]
    },
    [isDrawing, getCanvasPoint]
  )

  // Continue drawing - INSTANT EMISSION (every point immediately)
  const continueDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawingNow || !isDrawing) return

      e.preventDefault()
      const point = getCanvasPoint(e.nativeEvent)
      if (!point || !lastPointRef.current) return

      const canvas = canvasRef.current
      if (!canvas) return

      // Draw locally first (instant visual feedback)
      drawLine(lastPointRef.current, point, currentColor, currentWidth, currentTool)
      currentPathRef.current.push(point)

      // Calculate normalized coordinates (0-1 range)
      const fromNormalized: NormalizedPoint = {
        x: lastPointRef.current.x / canvas.width,
        y: lastPointRef.current.y / canvas.height,
      }
      const toNormalized: NormalizedPoint = {
        x: point.x / canvas.width,
        y: point.y / canvas.height,
      }

      // Emit IMMEDIATELY with both absolute and normalized coordinates
      socket.emit(GameEvent.DRAW, {
        roomId: roomId, // Critical for server routing
        type: 'draw',
        data: {
          // Absolute coordinates (for local rendering if needed)
          from: lastPointRef.current,
          to: point,
          // Normalized coordinates (0-1 range for remote rendering)
          fromNormalized: fromNormalized,
          toNormalized: toNormalized,
          color: currentColor,
          width: currentWidth,
          tool: currentTool,
        },
      })

      lastPointRef.current = point
    },
    [
      isDrawingNow,
      isDrawing,
      getCanvasPoint,
      drawLine,
      currentColor,
      currentWidth,
      currentTool,
      roomId,
    ]
  )

  // Stop drawing
  const stopDrawing = useCallback(() => {
    if (!isDrawingNow) return

    setIsDrawingNow(false)
    lastPointRef.current = null

    // Save to history
    if (currentPathRef.current.length > 0) {
      saveToHistory()
      currentPathRef.current = []
    }
  }, [isDrawingNow, saveToHistory])

  // Listen for remote drawing events
  useEffect(() => {
    const handleRemoteDraw = (data: any) => {
      if (!data) return
      
      const canvas = canvasRef.current
      if (!canvas) return
      
      // NEW FORMAT: Single line segment with normalized coordinates
      if (data.fromNormalized && data.toNormalized) {
        // Use normalized coordinates and scale to local canvas size
        const from: Point = {
          x: data.fromNormalized.x * canvas.width,
          y: data.fromNormalized.y * canvas.height,
        }
        const to: Point = {
          x: data.toNormalized.x * canvas.width,
          y: data.toNormalized.y * canvas.height,
        }
        drawLine(from, to, data.color, data.width, data.tool)
        return
      }
      
      // FALLBACK: Absolute coordinates (from and to)
      if (data.from && data.to && data.color && data.width && data.tool) {
        drawLine(data.from, data.to, data.color, data.width, data.tool)
        return
      }
      
      // LEGACY FORMAT: Array of points
      if (data.points && data.color && data.width && data.tool) {
        const { points, color, width, tool } = data
        drawPath(points, color, width, tool)
        return
      }
      
      // Handle format with type wrapper
      if (data.type === 'draw' && data.data) {
        // Recursively handle the nested data
        handleRemoteDraw(data.data)
      } else if (data.type === 'clear') {
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      } else if (data.type === 'undo' || data.type === 'redo') {
        // Undo/redo are handled locally, but could sync if needed
        // For now, each client maintains their own history
      }
    }

    const handleClearDraw = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    // Listen to draw events from server
    socket.on(GameEvent.DRAW_DATA, handleRemoteDraw)
    socket.on('clearDraw', handleClearDraw)
    
    // Legacy event listeners for backward compatibility
    socket.on('drawData', handleRemoteDraw)

    return () => {
      socket.off(GameEvent.DRAW_DATA, handleRemoteDraw)
      socket.off('drawData', handleRemoteDraw)
      socket.off('clearDraw', handleClearDraw)
    }
  }, [drawLine, drawPath])

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Toolbar */}
      {isDrawing && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-card rounded-xl border border-border shadow-lg">
          {/* Tools */}
          <div className="flex items-center gap-1 pr-2 border-r border-border">
            <Button
              size="icon"
              variant={currentTool === 'brush' ? 'default' : 'outline'}
              onClick={() => setCurrentTool('brush')}
              title="Brush"
            >
              <Brush className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant={currentTool === 'eraser' ? 'default' : 'outline'}
              onClick={() => setCurrentTool('eraser')}
              title="Eraser"
            >
              <Eraser className="h-4 w-4" />
            </Button>
          </div>

          {/* Color Picker */}
          <div className="relative pr-2 border-r border-border">
            <Button
              size="icon"
              variant="outline"
              onClick={() => setShowColorPicker(!showColorPicker)}
              title="Color"
              className="relative"
            >
              <div
                className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: currentColor }}
              />
            </Button>
            {showColorPicker && (
              <div className="absolute top-full mt-2 z-50 p-2 bg-popover rounded-lg border border-border shadow-xl">
                <div className="grid grid-cols-5 gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      className={cn(
                        'w-8 h-8 rounded-full border-2 transition-transform hover:scale-110',
                        currentColor === color
                          ? 'border-primary ring-2 ring-primary ring-offset-2'
                          : 'border-white shadow-sm'
                      )}
                      style={{ backgroundColor: color }}
                      onClick={() => {
                        setCurrentColor(color)
                        setShowColorPicker(false)
                      }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Brush Size */}
          <div className="relative pr-2 border-r border-border">
            <Button
              size="icon"
              variant="outline"
              onClick={() => setShowBrushSizes(!showBrushSizes)}
              title="Brush Size"
            >
              <Circle className="h-4 w-4" />
            </Button>
            {showBrushSizes && (
              <div className="absolute top-full mt-2 z-50 p-2 bg-popover rounded-lg border border-border shadow-xl">
                <div className="flex flex-col gap-2">
                  {BRUSH_SIZES.map((size) => (
                    <button
                      key={size}
                      className={cn(
                        'flex items-center justify-center w-16 h-8 rounded hover:bg-accent transition-colors',
                        currentWidth === size && 'bg-accent'
                      )}
                      onClick={() => {
                        setCurrentWidth(size)
                        setShowBrushSizes(false)
                      }}
                    >
                      <div
                        className="rounded-full bg-foreground"
                        style={{ width: size, height: size }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="outline"
              onClick={handleUndo}
              disabled={historyStep <= 0}
              title="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              onClick={handleRedo}
              disabled={historyStep >= history.length - 1}
              title="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              onClick={handleClear}
              title="Clear Canvas"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Canvas Container */}
      <div
        className={cn(
          'relative w-full aspect-video bg-white rounded-xl shadow-2xl overflow-hidden border-4 border-border',
          !isDrawing && 'cursor-not-allowed opacity-75'
        )}
      >
        <canvas
          ref={canvasRef}
          className={cn(
            'w-full h-full touch-none',
            isDrawing ? 'cursor-crosshair' : 'cursor-not-allowed'
          )}
          onMouseDown={startDrawing}
          onMouseMove={continueDrawing}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={continueDrawing}
          onTouchEnd={stopDrawing}
        />
        {!isDrawing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm">
            <p className="text-white text-lg font-semibold px-6 py-3 bg-black/50 rounded-xl">
              Wait for your turn to draw...
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

