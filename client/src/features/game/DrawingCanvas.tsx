import React, { useRef, useEffect, useState, useCallback } from 'react'
import { socket } from '../../services/socket-handler'
import { GameEvent, RoomState } from '../../types'
import { Button } from '../../components/ui/button'
import { cn } from '../../utils/utils'
import useIsMobile from '../../hooks/useIsMobile'
import { useRoom } from '../../context/RoomContext'
import {
  Brush,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Circle,
  Droplet,
  Check,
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
  const isMobile = useIsMobile()
  const { roomState } = useRoom()
  
  // Determine if we should show "wait" message
  // Only show during word selection phases, not during drawing phase
  const shouldShowWaitMessage = !isDrawing && (
    roomState === RoomState.CHOOSING_WORD || 
    roomState === RoomState.PLAYER_CHOOSE_WORD
  )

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

  // Clear canvas when a new turn starts (CHOOSE_WORD or CHOOSING_WORD event)
  useEffect(() => {
    const handleClearForNewTurn = () => {
      console.log('🧹 Clearing canvas for new turn');
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Reset history
      setHistory([]);
      setHistoryStep(-1);
      saveToHistory();
    };

    socket.on(GameEvent.CHOOSE_WORD, handleClearForNewTurn);
    socket.on(GameEvent.CHOOSING_WORD, handleClearForNewTurn);

    return () => {
      socket.off(GameEvent.CHOOSE_WORD, handleClearForNewTurn);
      socket.off(GameEvent.CHOOSING_WORD, handleClearForNewTurn);
    };
  }, [saveToHistory]);

  // Listen for remote drawing events
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
    <div className={cn('flex flex-col h-full', className)}>
      {/* Canvas Container */}
      <div
        className={cn(
          'relative w-full flex-1 bg-white overflow-hidden',
          isMobile ? 'rounded-none' : 'aspect-video rounded-xl shadow-2xl border-4 border-border',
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
        {shouldShowWaitMessage && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm">
            <p className="text-white text-lg font-semibold px-6 py-3 bg-black/50 rounded-xl">
              Wait for your turn to draw...
            </p>
          </div>
        )}
      </div>

      {/* Toolbar - Below canvas for mobile, above for desktop */}
      {isDrawing && (
        <div className={cn(
          'bg-white border-t border-border',
          isMobile ? 'px-3 py-2 shrink-0' : 'flex flex-wrap items-center gap-2 p-3 bg-card rounded-xl border border-border shadow-lg'
        )}>
          {isMobile ? (
            // Mobile Toolbar Layout - matches image design
            <div className="flex items-center gap-3">
              {/* Tools */}
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant={currentTool === 'brush' ? 'default' : 'ghost'}
                  onClick={() => setCurrentTool('brush')}
                  className={cn(
                    'h-10 w-10',
                    currentTool === 'brush' && 'bg-blue-500 text-white'
                  )}
                >
                  <Brush className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === 'eraser' ? 'default' : 'ghost'}
                  onClick={() => setCurrentTool('eraser')}
                  className={cn(
                    'h-10 w-10',
                    currentTool === 'eraser' && 'bg-blue-500 text-white'
                  )}
                >
                  <Eraser className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-10 w-10"
                >
                  <Droplet className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleUndo}
                  disabled={historyStep <= 0}
                  className="h-10 w-10"
                >
                  <Undo2 className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleRedo}
                  disabled={historyStep >= history.length - 1}
                  className="h-10 w-10"
                >
                  <Redo2 className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleClear}
                  className="h-10 w-10"
                >
                  <Trash2 className="h-5 w-5" />
                </Button>
              </div>

              {/* SIZE Slider */}
              <div className="flex-1 flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">SIZE</span>
                <input
                  type="range"
                  min="2"
                  max="24"
                  value={currentWidth}
                  onChange={(e) => {
                    const newWidth = parseInt(e.target.value)
                    setCurrentWidth(newWidth)
                  }}
                  className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Color Palette */}
              <div className="flex items-center gap-1">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setCurrentColor(color)}
                    className={cn(
                      'w-8 h-8 rounded-full border-2 transition-all relative',
                      currentColor === color 
                        ? 'border-gray-400 scale-110' 
                        : 'border-gray-300'
                    )}
                    style={{ backgroundColor: color }}
                  >
                    {currentColor === color && (
                      <Check className="h-4 w-4 text-white absolute inset-0 m-auto drop-shadow-md" />
                    )}
                  </button>
                ))}
                <button className="w-8 h-8 rounded-full border-2 border-gray-300 flex items-center justify-center bg-gray-100">
                  <span className="text-gray-600 text-lg">+</span>
                </button>
              </div>
            </div>
          ) : (
            // Desktop Toolbar Layout
            <>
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
            </>
          )}
        </div>
      )}
    </div>
  )
}

