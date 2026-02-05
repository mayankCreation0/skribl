import React, { useRef, useEffect, useState, useCallback } from 'react'
import { socket } from '../../services/socket'
import { GameEvent, RoomState } from '../../types'
import { Button } from '../../components/ui/button'
import { Slider } from '../../components/ui/slider'
import { cn } from '../../utils/utils'
import useIsMobile from '../../hooks/useIsMobile'
import { useRoom } from '../../context/RoomContext'
import {
  Brush,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  PaintBucket,
  Check,
} from 'lucide-react'
import { Popover, PopoverTrigger, PopoverContent } from '../../components/ui/popover'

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
  '#000000', '#808080', '#EF4444', // Row 1: Black, Gray, Red
  '#F59E0B', '#EAB308', '#22C55E', // Row 2: Orange, Yellow, Green  
  '#3B82F6', '#8B5CF6', '#EC4899', // Row 3: Blue, Purple, Pink
  '#FFFFFF', '#D4D4D4', '#F97316', // Row 4: White, Light Gray, Bright Orange
]

export default function DrawingCanvas({ roomId, isDrawing, className }: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Drawing State
  const [isDrawingNow, setIsDrawingNow] = useState(false)
  const [currentTool, setCurrentTool] = useState<'brush' | 'eraser' | 'fill'>('brush')
  const [currentColor, setCurrentColor] = useState('#000000')
  const [currentWidth, setCurrentWidth] = useState(4)

  // History State
  const [history, setHistory] = useState<ImageData[]>([])
  const [historyStep, setHistoryStep] = useState(-1)

  // UI State
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false)

  // Refs
  const lastPointRef = useRef<Point | null>(null)
  const currentPathRef = useRef<Point[]>([])

  const isMobile = useIsMobile()
  const { roomState } = useRoom()

  // Batching
  const batchedPointsRef = useRef<Array<{
    from: Point, to: Point, fromNormalized: NormalizedPoint, toNormalized: NormalizedPoint,
    color: string, width: number, tool: 'brush' | 'eraser'
  }>>([])
  const batchTimerRef = useRef<NodeJS.Timeout | null>(null)
  const BATCH_INTERVAL = 50

  const shouldShowWaitMessage = !isDrawing && (
    roomState === RoomState.CHOOSING_WORD ||
    roomState === RoomState.PLAYER_CHOOSE_WORD
  )

  const flushBatchedPoints = useCallback(() => {
    if (batchedPointsRef.current.length === 0) return
    socket.emit(GameEvent.DRAW, {
      roomId,
      type: 'draw_batch',
      data: { batch: batchedPointsRef.current },
    })
    batchedPointsRef.current = []
  }, [roomId])

  useEffect(() => {
    return () => {
      if (batchTimerRef.current) {
        clearTimeout(batchTimerRef.current)
        flushBatchedPoints()
      }
    }
  }, [flushBatchedPoints])

  // Save to history function - defined early so other functions can use it
  // Limit history to prevent memory issues
  const MAX_HISTORY_SIZE = 20
  
  const saveToHistory = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      setHistory((prev) => {
        const newHistory = prev.slice(0, historyStep + 1)
        newHistory.push(imageData)
        // Keep only the last MAX_HISTORY_SIZE items to prevent memory overflow
        if (newHistory.length > MAX_HISTORY_SIZE) {
          return newHistory.slice(newHistory.length - MAX_HISTORY_SIZE)
        }
        return newHistory
      })
      setHistoryStep((prev) => Math.min(prev + 1, MAX_HISTORY_SIZE - 1))
    } catch (e) {
      console.error('Failed to save canvas history:', e)
    }
  }, [historyStep])

  // --- FLOOD FILL LOGIC ---
  const floodFill = useCallback((startX: number, startY: number, fillColor: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Parse hex color to RGB
    const hexToRgb = (hex: string) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : { r: 0, g: 0, b: 0 };
    };

    const targetRgb = hexToRgb(fillColor);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { width, height, data } = imageData;

    const getPixelPos = (x: number, y: number) => (y * width + x) * 4;
    const startPos = getPixelPos(startX, startY);

    // Target color (color to replace)
    const startR = data[startPos];
    const startG = data[startPos + 1];
    const startB = data[startPos + 2];
    const startA = data[startPos + 3];

    // If trying to fill with same color, return
    if (startR === targetRgb.r && startG === targetRgb.g && startB === targetRgb.b && startA === 255) return;

    const matchStartColor = (pos: number) => {
      return data[pos] === startR && data[pos + 1] === startG && data[pos + 2] === startB && data[pos + 3] === startA;
    };

    const colorPixel = (pos: number) => {
      data[pos] = targetRgb.r;
      data[pos + 1] = targetRgb.g;
      data[pos + 2] = targetRgb.b;
      data[pos + 3] = 255; // Alpha
    };

    // BFS Queue
    const queue: [number, number][] = [[startX, startY]];

    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      const pos = getPixelPos(x, y);

      if (matchStartColor(pos)) {
        colorPixel(pos);

        if (x > 0) queue.push([x - 1, y]);
        if (x < width - 1) queue.push([x + 1, y]);
        if (y > 0) queue.push([x, y - 1]);
        if (y < height - 1) queue.push([x, y + 1]);
      }
    }

    ctx.putImageData(imageData, 0, 0);
    saveToHistory();

    // Emit fill event with canvas state for synchronization
    // Use PNG for lossless quality (no compression artifacts)
    try {
      const imageDataUrl = canvas.toDataURL('image/png'); // PNG for perfect quality
      socket.emit(GameEvent.DRAW, {
        roomId,
        type: 'fill',
        data: {
          imageDataUrl
        }
      });
    } catch (error) {
      console.error('Failed to send fill canvas state:', error);
      // Fallback: just notify that a fill happened without sending full state
      socket.emit(GameEvent.DRAW, {
        roomId,
        type: 'fill_signal',
        data: {
          x: startX / canvas.width,
          y: startY / canvas.height,
          color: fillColor
        }
      });
    }

  }, [roomId, saveToHistory]);
  // --- END FLOOD FILL ---

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const resizeCanvas = () => {
      const container = canvas.parentElement
      if (!container) return
      const rect = container.getBoundingClientRect()
      
      // Only save if canvas already has content
      const hasContent = canvas.width > 0 && canvas.height > 0
      const oldImageData = hasContent ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null

      canvas.width = rect.width
      canvas.height = rect.height

      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Restore old content if it existed
      if (oldImageData) {
        try {
          ctx.putImageData(oldImageData, 0, 0)
        } catch (e) {
          console.warn('Could not restore canvas content after resize:', e)
        }
      }
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    return () => window.removeEventListener('resize', resizeCanvas)
  }, [])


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
    
    // Emit undo event with canvas data for synchronization
    try {
      const imageDataUrl = canvas.toDataURL('image/png') // PNG for lossless quality
      socket.emit(GameEvent.DRAW, {
        roomId,
        type: 'undo',
        data: { imageDataUrl }
      })
    } catch (error) {
      console.error('Failed to send undo canvas state:', error)
    }
  }, [historyStep, history, roomId])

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
    
    // Emit redo event with canvas data for synchronization
    try {
      const imageDataUrl = canvas.toDataURL('image/png') // PNG for lossless quality
      socket.emit(GameEvent.DRAW, {
        roomId,
        type: 'redo',
        data: { imageDataUrl }
      })
    } catch (error) {
      console.error('Failed to send redo canvas state:', error)
    }
  }, [historyStep, history, roomId])

  const handleClear = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    saveToHistory()
    socket.emit(GameEvent.DRAW_CLEAR)
  }, [saveToHistory])

  const getCanvasPoint = useCallback((e: MouseEvent | TouchEvent): Point | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0]?.clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0]?.clientY : e.clientY
    if (clientX === undefined || clientY === undefined) return null
    return { x: ((clientX - rect.left) / rect.width) * canvas.width, y: ((clientY - rect.top) / rect.height) * canvas.height }
  }, [])

  const drawLine = useCallback((from: Point, to: Point, color: string, width: number, tool: 'brush' | 'eraser') => {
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
  }, [])

  const clearCanvasToWhite = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }, [])

  const applyDrawingReplay = useCallback(async (events: any[]) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    clearCanvasToWhite()

    // Reset local history (a reconnecting drawer should get a clean history)
    setHistory([])
    setHistoryStep(-1)

    // Replay sequentially to preserve order (image-based ops must be awaited)
    for (const evt of events || []) {
      if (!evt) continue

      // Server stores draw_batch as { type: 'draw_batch', batch: [...] }
      const type = evt.type

      if (type === 'draw_batch' && Array.isArray(evt.batch)) {
        evt.batch.forEach((point: any) => {
          if (point?.fromNormalized && point?.toNormalized) {
            const from = { x: point.fromNormalized.x * canvas.width, y: point.fromNormalized.y * canvas.height }
            const to = { x: point.toNormalized.x * canvas.width, y: point.toNormalized.y * canvas.height }
            drawLine(from, to, point.color, point.width, point.tool)
          }
        })
        continue
      }

      if (type === 'dot' && evt.data?.point) {
        const point = {
          x: evt.data.point.x * canvas.width,
          y: evt.data.point.y * canvas.height,
        }
        ctx.globalCompositeOperation = evt.data.tool === 'eraser' ? 'destination-out' : 'source-over'
        ctx.fillStyle = evt.data.color
        ctx.beginPath()
        ctx.arc(point.x, point.y, evt.data.width / 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.closePath()
        continue
      }

      if (type === 'clear') {
        clearCanvasToWhite()
        continue
      }

      // Image snapshot operations: fill/undo/redo
      if ((type === 'fill' || type === 'undo' || type === 'redo') && evt.data?.imageDataUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image()
          img.onload = () => {
            clearCanvasToWhite()
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            resolve()
          }
          img.onerror = () => resolve()
          img.src = evt.data.imageDataUrl
        })
        continue
      }
    }
  }, [clearCanvasToWhite, drawLine])

  const startDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return

    const point = getCanvasPoint(e.nativeEvent)
    if (!point) return

    if (currentTool === 'fill') {
      floodFill(Math.floor(point.x), Math.floor(point.y), currentColor)
      return
    }

    setIsDrawingNow(true)
    lastPointRef.current = point
    currentPathRef.current = [point]
    
    // Draw a dot immediately for single clicks
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.globalCompositeOperation = currentTool === 'eraser' ? 'destination-out' : 'source-over'
        ctx.fillStyle = currentColor
        ctx.beginPath()
        ctx.arc(point.x, point.y, currentWidth / 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.closePath()
      }
    }
  }, [isDrawing, getCanvasPoint, currentTool, currentColor, currentWidth, floodFill])

  const continueDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawingNow || !isDrawing || currentTool === 'fill') return
    const point = getCanvasPoint(e.nativeEvent)
    if (!point || !lastPointRef.current) return
    const canvas = canvasRef.current
    if (!canvas) return

    drawLine(lastPointRef.current, point, currentColor, currentWidth, currentTool)
    currentPathRef.current.push(point)

    const fromNormalized: NormalizedPoint = { x: lastPointRef.current.x / canvas.width, y: lastPointRef.current.y / canvas.height }
    const toNormalized: NormalizedPoint = { x: point.x / canvas.width, y: point.y / canvas.height }

    batchedPointsRef.current.push({
      from: lastPointRef.current, to: point, fromNormalized, toNormalized, color: currentColor, width: currentWidth, tool: currentTool as 'brush' | 'eraser'
    })

    if (!batchTimerRef.current) {
      batchTimerRef.current = setTimeout(() => { flushBatchedPoints(); batchTimerRef.current = null }, BATCH_INTERVAL)
    }
    lastPointRef.current = point
  }, [isDrawingNow, isDrawing, getCanvasPoint, drawLine, currentColor, currentWidth, currentTool, flushBatchedPoints])

  const stopDrawing = useCallback(() => {
    if (!isDrawingNow) return
    if (batchTimerRef.current) { clearTimeout(batchTimerRef.current); batchTimerRef.current = null }
    flushBatchedPoints()
    
    // If user clicked without moving (single dot), emit it
    if (currentPathRef.current.length === 1) {
      const canvas = canvasRef.current
      if (canvas) {
        const point = currentPathRef.current[0]
        const normalizedPoint: NormalizedPoint = { 
          x: point.x / canvas.width, 
          y: point.y / canvas.height 
        }
        socket.emit(GameEvent.DRAW, {
          roomId,
          type: 'dot',
          data: {
            point: normalizedPoint,
            color: currentColor,
            width: currentWidth,
            tool: currentTool
          }
        })
      }
    }
    
    setIsDrawingNow(false)
    lastPointRef.current = null
    if (currentPathRef.current.length > 0) { saveToHistory(); currentPathRef.current = [] }
  }, [isDrawingNow, saveToHistory, flushBatchedPoints, roomId, currentColor, currentWidth, currentTool])

  // Remote events
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleRemoteDraw = (data: {type?: string; data?: any; batch?: Array<{fromNormalized: NormalizedPoint; toNormalized: NormalizedPoint; color: string; width: number; tool: 'brush' | 'eraser'}>}) => {
      if (!data) return
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      if (data.type === 'fill' && data.data?.imageDataUrl) {
        // Handle remote fill - load the exact canvas state from the drawer for perfect sync
        const img = new Image()
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          // Draw the image to fill the entire canvas
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          saveToHistory()
        }
        img.onerror = () => {
          console.error('Failed to load fill image')
        }
        img.src = data.data.imageDataUrl
        return
      }

      // Fallback for fill_signal (when memory constraints prevent sending full canvas)
      if (data.type === 'fill_signal' && data.data) {
        const x = Math.floor(data.data.x * canvas.width)
        const y = Math.floor(data.data.y * canvas.height)
        const fillColor = data.data.color
        
        // Perform local flood fill as fallback
        const hexToRgb = (hex: string) => {
          const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
          return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
          } : { r: 0, g: 0, b: 0 }
        }

        const targetRgb = hexToRgb(fillColor)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const { width, height, data: pixels } = imageData

        const getPixelPos = (x: number, y: number) => (y * width + x) * 4
        const startPos = getPixelPos(x, y)

        const startR = pixels[startPos]
        const startG = pixels[startPos + 1]
        const startB = pixels[startPos + 2]
        const startA = pixels[startPos + 3]

        if (startR === targetRgb.r && startG === targetRgb.g && startB === targetRgb.b && startA === 255) return

        const matchStartColor = (pos: number) => {
          return pixels[pos] === startR && pixels[pos + 1] === startG && pixels[pos + 2] === startB && pixels[pos + 3] === startA
        }

        const colorPixel = (pos: number) => {
          pixels[pos] = targetRgb.r
          pixels[pos + 1] = targetRgb.g
          pixels[pos + 2] = targetRgb.b
          pixels[pos + 3] = 255
        }

        const queue: [number, number][] = [[x, y]]
        while (queue.length > 0) {
          const [px, py] = queue.shift()!
          const pos = getPixelPos(px, py)
          if (matchStartColor(pos)) {
            colorPixel(pos)
            if (px > 0) queue.push([px - 1, py])
            if (px < width - 1) queue.push([px + 1, py])
            if (py > 0) queue.push([px, py - 1])
            if (py < height - 1) queue.push([px, py + 1])
          }
        }

        ctx.putImageData(imageData, 0, 0)
        saveToHistory()
        return
      }

      if (data.type === 'draw_batch' && data.batch) {
        data.batch.forEach((point) => {
          if (point.fromNormalized && point.toNormalized) {
            const from = { x: point.fromNormalized.x * canvas.width, y: point.fromNormalized.y * canvas.height }
            const to = { x: point.toNormalized.x * canvas.width, y: point.toNormalized.y * canvas.height }
            drawLine(from, to, point.color, point.width, point.tool)
          }
        })
        return
      }

      if (data.type === 'dot' && data.data) {
        // Handle remote dot (single click)
        const point = {
          x: data.data.point.x * canvas.width,
          y: data.data.point.y * canvas.height
        }
        ctx.globalCompositeOperation = data.data.tool === 'eraser' ? 'destination-out' : 'source-over'
        ctx.fillStyle = data.data.color
        ctx.beginPath()
        ctx.arc(point.x, point.y, data.data.width / 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.closePath()
        return
      }

      if (data.type === 'clear') {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        saveToHistory()
        return
      }

      if (data.type === 'undo' && data.data?.imageDataUrl) {
        // Handle remote undo - load the canvas state from the drawer
        const img = new Image()
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          saveToHistory()
        }
        img.src = data.data.imageDataUrl
        return
      }

      if (data.type === 'redo' && data.data?.imageDataUrl) {
        // Handle remote redo - load the canvas state from the drawer
        const img = new Image()
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          saveToHistory()
        }
        img.src = data.data.imageDataUrl
        return
      }
    }

    const handleTurnEnd = () => {
      // Clear canvas when round ends
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      // Reset history
      setHistory([])
      setHistoryStep(-1)
      saveToHistory()
    }
    
    socket.on(GameEvent.DRAW_DATA, handleRemoteDraw)
    socket.on(GameEvent.TURN_END, handleTurnEnd)
    return () => { 
      socket.off(GameEvent.DRAW_DATA, handleRemoteDraw) 
      socket.off(GameEvent.TURN_END, handleTurnEnd)
    }
  }, [drawLine, saveToHistory, historyStep, history])

  // Rehydrate canvas after reconnect / mid-game join (server sends GAME_STATE with full room data)
  useEffect(() => {
    const handleGameState = (payload: any) => {
      const drawingData = payload?.room?.gameState?.drawingData
      if (!Array.isArray(drawingData)) return
      // Only rehydrate when we have a canvas size
      const canvas = canvasRef.current
      if (!canvas || canvas.width === 0 || canvas.height === 0) return
      applyDrawingReplay(drawingData)
    }

    socket.on(GameEvent.GAME_STATE, handleGameState)
    return () => socket.off(GameEvent.GAME_STATE, handleGameState)
  }, [applyDrawingReplay])

  return (
    <div className={cn('flex flex-col h-full relative', className)}>
      <div className={cn(
        'relative w-full flex-1 bg-white overflow-hidden',
        isMobile ? 'rounded-none' : 'rounded-none',
        !isDrawing && 'cursor-not-allowed opacity-90'
      )}>
        <canvas
          ref={canvasRef}
          className={cn('w-full h-full touch-none', isDrawing ? (currentTool === 'fill' ? 'cursor-crosshair' : 'cursor-crosshair') : 'cursor-not-allowed')}
          onMouseDown={startDrawing} onMouseMove={continueDrawing} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
          onTouchStart={startDrawing} onTouchMove={continueDrawing} onTouchEnd={stopDrawing}
        />
        {shouldShowWaitMessage && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm animate-in fade-in">
            {/* ... Wait message ... */}
          </div>
        )}
      </div>

      {/* Fixed Toolbar at Bottom of Canvas */}
      {isDrawing && (
        <div className="w-full bg-white dark:bg-gray-900 border-t-2 border-gray-200 dark:border-gray-700">
          <div className="max-w-6xl mx-auto px-2 py-1 ">
            
            {/* Main Controls - Responsive Layout */}
            <div className="flex flex-col gap-1 sm:gap-2">
              
              {/* Tools & Actions Row */}
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                
                {/* Drawing Tools */}
                <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-0.5 sm:p-1.5 rounded-lg sm:rounded-xl gap-1">
                  {[
                    { id: 'brush', icon: Brush, label: 'Brush' },
                    { id: 'eraser', icon: Eraser, label: 'Eraser' },
                    { id: 'fill', icon: PaintBucket, label: 'Fill' }
                  ].map(t => (
                    <Button
                      key={t.id}
                      size="icon"
                      variant={currentTool === t.id ? 'default' : 'ghost'}
                      onClick={() => setCurrentTool(t.id as 'brush' | 'eraser' | 'fill')}
                      className={cn(
                        "rounded-lg h-7 w-7 sm:h-10 sm:w-10 transition-all",
                        currentTool === t.id && "shadow-md scale-105 bg-blue-500 hover:bg-blue-600 text-white"
                      )}
                      title={t.label}
                    >
                      <t.icon className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                    </Button>
                  ))}
                  
                  {/* Color Picker Button - Mobile Only */}
                  {isMobile && (
                    <Popover open={isColorPickerOpen} onOpenChange={setIsColorPickerOpen}>
                      <PopoverTrigger asChild>
                        <button
                          className={cn(
                            "rounded-lg h-7 w-7 border-2 transition-all hover:scale-105",
                            "border-gray-300 dark:border-gray-600 shadow-sm hover:shadow-md"
                          )}
                          style={{ backgroundColor: currentColor }}
                          title="Select Color"
                        />
                      </PopoverTrigger>
                      <PopoverContent 
                        className="w-auto p-2 sm:p-3 bg-white dark:bg-gray-800"
                        align="start"
                        side="top"
                      >
                        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                          {COLORS.map((c) => (
                            <button
                              key={c}
                              onClick={() => {
                                setCurrentColor(c)
                                setIsColorPickerOpen(false)
                              }}
                              className={cn(
                                "aspect-square rounded-full border-2 transition-all hover:scale-110 w-7 h-7 sm:w-8 sm:h-8",
                                currentColor === c 
                                  ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-800 scale-110 border-white dark:border-gray-900 shadow-lg" 
                                  : "border-gray-300 dark:border-gray-600"
                              )}
                              style={{ backgroundColor: c }}
                              title={c}
                            >
                              {currentColor === c && (
                                <Check className={cn("h-3.5 w-3.5 sm:h-4 sm:w-4 mx-auto", c === '#FFFFFF' || c === '#EAB308' ? "text-gray-800" : "text-white")} />
                              )}
                            </button>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>

                {/* Size Slider - Desktop (1250px and above) */}
                <div className="hidden slider:flex items-center gap-3 flex-1 max-w-[280px] bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-xl">
                  <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap">SIZE</span>
                  <Slider 
                    value={[currentWidth]} 
                    onValueChange={(v) => setCurrentWidth(v[0])} 
                    min={2} 
                    max={40} 
                    step={2}
                    className="flex-1"
                  />
                  <span className="text-xs font-mono font-semibold min-w-[35px] text-gray-900 dark:text-white">{currentWidth}px</span>
                </div>

                {/* History Actions */}
                <div className="flex items-center gap-0.5 sm:gap-1.5 bg-gray-100 dark:bg-gray-800 p-0.5 sm:p-1.5 rounded-lg sm:rounded-xl">
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={handleUndo} 
                    disabled={historyStep <= 0} 
                    className="rounded-lg h-7 w-7 sm:h-10 sm:w-10 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
                    title="Undo"
                  >
                    <Undo2 className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                  </Button>
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={handleRedo} 
                    disabled={historyStep >= history.length - 1} 
                    className="rounded-lg h-7 w-7 sm:h-10 sm:w-10 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
                    title="Redo"
                  >
                    <Redo2 className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                  </Button>
                  <div className="w-px h-5 sm:h-7 bg-gray-300 dark:bg-gray-600 mx-0.5" />
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={handleClear} 
                    className="rounded-lg h-7 w-7 sm:h-10 sm:w-10 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    title="Clear Canvas"
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                  </Button>
                </div>
              </div>

              {/* Size Slider - Mobile to 1250px (below tools) */}
              <div className="flex slider:hidden items-center gap-1 sm:gap-1.5 bg-gray-100 dark:bg-gray-800 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg">
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">SIZE</span>
                <Slider 
                  value={[currentWidth]} 
                  onValueChange={(v) => setCurrentWidth(v[0])} 
                  min={2} 
                  max={40} 
                  step={2}
                  className="flex-1"
                />
                <span className="text-xs font-mono font-semibold min-w-[28px] sm:min-w-[32px] text-gray-900 dark:text-white">{currentWidth}px</span>
              </div>

              {/* Colors Grid - Desktop Only (> 1024px) */}
              {!isMobile && (
                <div className="grid grid-cols-12 gap-1.5 sm:gap-1">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCurrentColor(c)}
                      className={cn(
                        "aspect-square rounded-full border-2 transition-all hover:scale-110",
                        currentColor === c 
                          ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900 scale-110 border-white dark:border-gray-900 shadow-lg" 
                          : "border-gray-300 dark:border-gray-600"
                      )}
                      style={{ backgroundColor: c }}
                      title={c}
                    >
                      {currentColor === c && (
                        <Check className={cn("h-3 w-3 sm:h-4 sm:w-4 mx-auto", c === '#FFFFFF' || c === '#EAB308' ? "text-gray-800" : "text-white")} />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


