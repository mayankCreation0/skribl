import { GripHorizontal } from 'lucide-react';
import { cn } from '../../utils/utils';

interface ResizeHandleProps {
  onResizeStart: (clientY: number) => void;
  isResizing: boolean;
  className?: string;
}

const ResizeHandle: React.FC<ResizeHandleProps> = ({ 
  onResizeStart, 
  isResizing,
  className 
}) => {
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onResizeStart(e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length > 0) {
      onResizeStart(e.touches[0].clientY);
    }
  };

  return (
    <div
      className={cn(
        "relative w-full h-2 shrink-0 touch-none cursor-ns-resize group z-10",
        "bg-border hover:bg-primary-400 transition-colors duration-150",
        isResizing && "bg-primary-500",
        className
      )}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize canvas"
    >
      {/* Visual indicator */}
      <div className={cn(
        "absolute inset-0 flex items-center justify-center",
        "opacity-60 group-hover:opacity-100 transition-opacity",
        isResizing && "opacity-100"
      )}>
        <GripHorizontal className="h-4 w-4 text-foreground" />
      </div>
      
      {/* Increased touch target */}
      <div className="absolute inset-x-0 -top-3 -bottom-3" />
    </div>
  );
};

export default ResizeHandle;

