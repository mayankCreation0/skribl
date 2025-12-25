import DrawingCanvas from './game/DrawingCanvas'
import { Room } from '../types'
import { useRoom } from '../context/RoomContext'

const GameCanvas = ({ room }: { room: Room }) => {
  const { myTurn, roomId } = useRoom()

  return (
    <div id="game-canvas">
      <DrawingCanvas 
        roomId={roomId} 
        isDrawing={myTurn} 
        className="w-full"
      />
    </div>
  )
}

export default GameCanvas
