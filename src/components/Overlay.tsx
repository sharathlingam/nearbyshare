import { usePeersStore } from "../store/peers";
import { PeerBubble } from "./PeerBubble";

export function Overlay() {
  const peers = usePeersStore((state) => state.peers);
  const transfers = usePeersStore((state) => state.transfers);
  const overlayVisible = usePeersStore((state) => state.overlayVisible);
  const setOverlayVisible = usePeersStore((state) => state.setOverlayVisible);

  if (!overlayVisible) {
    return null;
  }

  // Group peers by position
  const leftPeers = peers.filter((p) => p.position === "Left");
  const rightPeers = peers.filter((p) => p.position === "Right");
  const centerPeers = peers.filter((p) => p.position === "Center");
  const unpositionedPeers = peers.filter((p) => p.position === null);

  const handleBackgroundClick = () => {
    setOverlayVisible(false);
  };

  const handlePeerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 w-screen h-screen bg-black/20 backdrop-blur-sm z-50"
      onClick={handleBackgroundClick}
    >
      {/* No peers message */}
      {peers.length === 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="bg-white/90 rounded-lg p-8 shadow-lg">
            <p className="text-gray-700 text-lg font-medium mb-2">No peers found</p>
            <p className="text-gray-500 text-sm">
              Make sure another device is running Files Sharer on the same network
            </p>
          </div>
        </div>
      )}

      {/* Left group */}
      {leftPeers.length > 0 && (
        <div className="absolute left-8 top-1/2 -translate-y-1/2 flex flex-col gap-4">
          {leftPeers.map((peer) => (
            <div key={peer.id} onClick={handlePeerClick}>
              <PeerBubble peer={peer} transferState={transfers[peer.id]} />
            </div>
          ))}
        </div>
      )}

      {/* Right group */}
      {rightPeers.length > 0 && (
        <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col gap-4">
          {rightPeers.map((peer) => (
            <div key={peer.id} onClick={handlePeerClick}>
              <PeerBubble peer={peer} transferState={transfers[peer.id]} />
            </div>
          ))}
        </div>
      )}

      {/* Center group */}
      {centerPeers.length > 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col gap-4">
          {centerPeers.map((peer) => (
            <div key={peer.id} onClick={handlePeerClick}>
              <PeerBubble peer={peer} transferState={transfers[peer.id]} />
            </div>
          ))}
        </div>
      )}

      {/* Unpositioned peers at bottom center */}
      {unpositionedPeers.length > 0 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
          {unpositionedPeers.map((peer) => (
            <div key={peer.id} onClick={handlePeerClick}>
              <PeerBubble peer={peer} transferState={transfers[peer.id]} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
