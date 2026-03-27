import { useEffect, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { usePeersStore } from "../store/peers";
import type { Peer, TransferState } from "../lib/tauri";

interface PeerBubbleProps {
  peer: Peer;
  transferState: TransferState | undefined;
}

interface DragDropPayload {
  paths: string[];
  position: { x: number; y: number };
}

export function PeerBubble({ peer, transferState }: PeerBubbleProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const sendFile = usePeersStore((state) => state.sendFile);

  // Auto-reset Done/Failed states after 2 seconds
  useEffect(() => {
    if (!transferState) return;

    if (transferState.kind === "Done" || transferState.kind === "Failed") {
      const timer = setTimeout(() => {
        // State will be reset by backend or can be managed here
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [transferState]);

  // Listen for Tauri drag-drop events
  useEffect(() => {
    let unlisten: UnlistenFn | undefined;

    const setupListener = async () => {
      unlisten = await listen<DragDropPayload>("tauri://drag-drop", (event) => {
        if (isDragOver && event.payload.paths.length > 0) {
          const filePath = event.payload.paths[0];
          sendFile(peer.id, filePath);
          setIsDragOver(false);
        }
      });
    };

    setupListener();

    return () => {
      if (unlisten) {
        unlisten();
      }
    };
  }, [isDragOver, peer.id, sendFile]);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  // Get initial letter for peer
  const initial = peer.name.charAt(0).toUpperCase();

  // Determine visual state
  const getStateClasses = () => {
    if (isDragOver) {
      return "scale-110 bg-blue-400 border-blue-300";
    }

    if (!transferState || transferState.kind === "Idle") {
      return "bg-white/90 border-white";
    }

    switch (transferState.kind) {
      case "Sending":
        return "bg-blue-100 border-blue-200";
      case "Receiving":
        return "bg-green-100 border-green-200";
      case "Done":
        return "bg-green-400 border-green-500";
      case "Failed":
        return "bg-red-400 border-red-500";
      default:
        return "bg-white/90 border-white";
    }
  };

  // Render content based on state
  const renderContent = () => {
    if (isDragOver) {
      return (
        <div className="text-white text-center">
          <svg className="w-8 h-8 mx-auto mb-1" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v10.586l2.293-2.293a1 1 0 011.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 14.586V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          <div className="text-xs">Drop</div>
        </div>
      );
    }

    if (!transferState || transferState.kind === "Idle") {
      return <div className="text-4xl font-semibold text-gray-700">{initial}</div>;
    }

    switch (transferState.kind) {
      case "Sending":
        return (
          <>
            <ProgressRing progress={transferState.progress} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-sm font-medium text-gray-700">
                {Math.round(transferState.progress)}%
              </div>
            </div>
          </>
        );

      case "Receiving":
        return (
          <div className="text-center px-2">
            <div className="text-xs font-medium text-gray-700 truncate max-w-[80px] mb-1">
              {transferState.filename}
            </div>
            <div className="text-sm font-semibold text-gray-800">
              {Math.round(transferState.progress)}%
            </div>
          </div>
        );

      case "Done":
        return (
          <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        );

      case "Failed":
        return (
          <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
          </svg>
        );

      default:
        return <div className="text-4xl font-semibold text-gray-700">{initial}</div>;
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`
          relative w-24 h-24 rounded-full border-2
          flex items-center justify-center
          transition-all duration-300
          cursor-pointer
          ${getStateClasses()}
        `}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {renderContent()}
      </div>
      <div className="text-sm text-white font-medium text-center max-w-[100px] truncate">
        {peer.name}
      </div>
    </div>
  );
}

// Progress ring component
interface ProgressRingProps {
  progress: number;
}

function ProgressRing({ progress }: ProgressRingProps) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <svg
      className="absolute inset-0 w-full h-full -rotate-90"
      viewBox="0 0 96 96"
    >
      <circle
        cx="48"
        cy="48"
        r={radius}
        fill="none"
        stroke="#e5e7eb"
        strokeWidth="4"
      />
      <circle
        cx="48"
        cy="48"
        r={radius}
        fill="none"
        stroke="#3b82f6"
        strokeWidth="4"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-300"
      />
    </svg>
  );
}
