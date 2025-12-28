/* eslint-disable @typescript-eslint/no-unused-vars */
import DrawingCanvas from './DrawingCanvas'
import { Room, RoomState } from '../../types'
import { useRoom } from '../../context/RoomContext'

const GameCanvas = ({ room }: { room: Room }) => {
  const { myTurn, roomId, roomState } = useRoom()

  // Only allow drawing when it's my turn AND we're in DRAWING state (not choosing word)
  const canDraw = myTurn && roomState === RoomState.DRAWING

  return (
    <div id="game-canvas" className="h-full w-full">
      <DrawingCanvas 
        roomId={roomId} 
        isDrawing={canDraw} 
        className="w-full h-full"
      />
    </div>
  )
}

export default GameCanvas
