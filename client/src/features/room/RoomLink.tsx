import { useEffect, useRef, useState } from "react";
import { useRoom } from "../../context/RoomContext";
import { LinkIcon, Share2 } from "lucide-react";
import Tippy from "@tippyjs/react";
import "tippy.js/dist/tippy.css";
import { Button } from "../../components/ui/button";
import clsx from "clsx";
import { copyInviteLink, shareInviteLink, updateURLWithRoomId } from "../../utils/urlManager";

const RoomLink = ({ className }: { className?: string }) => {
  const { roomId } = useRoom();
  const [showCopied, setShowCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  // Update URL when room ID changes
  useEffect(() => {
    if (roomId) {
      updateURLWithRoomId(roomId);
    }
  }, [roomId]);

  async function handleCopy() {
    if (!roomId) {
      console.warn("Room ID not available");
      return;
    }

    const success = await copyInviteLink();
    if (success) {
      setShowCopied(true);
      setTimeout(() => setShowCopied(false), 2000);
    }
  }

  async function handleShare() {
    if (!roomId) return;
    
    const shared = await shareInviteLink();
    if (!shared) {
      // Fallback to copy if share fails/cancelled
      handleCopy();
    }
  }

  return (
    <div className={clsx("flex gap-2", className)}>
      <Tippy
        content={showCopied ? "Copied!" : "Copy invite link"}
        placement="bottom"
        trigger="mouseenter focus"
        animation="fade"
        visible={showCopied ? true : undefined}
      >
        <Button
          onClick={handleCopy}
          className={clsx("flex-1", className)}
          variant={showCopied ? "success" : "default"}
        >
          <LinkIcon className="w-4 h-4 mr-2" />
          <span>{showCopied ? "Copied!" : "Invite"}</span>
        </Button>
      </Tippy>
      
      {canShare && (
        <Button
          onClick={handleShare}
          variant="outline"
          size="icon"
          title="Share link"
        >
          <Share2 className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
};

export default RoomLink;
