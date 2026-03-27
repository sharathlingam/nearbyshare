import { usePeersStore } from "../store/peers";

export function Overlay() {
  const peers = usePeersStore((state) => state.peers);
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
      {/* Left group */}
      {leftPeers.length > 0 && (
        <div className="absolute left-8 top-1/2 -translate-y-1/2 flex flex-col gap-4">
          {leftPeers.map((peer) => (
            <div
              key={peer.id}
              className="peer-placeholder"
              onClick={handlePeerClick}
            >
              {peer.name}
            </div>
          ))}
        </div>
      )}

      {/* Right group */}
      {rightPeers.length > 0 && (
        <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col gap-4">
          {rightPeers.map((peer) => (
            <div
              key={peer.id}
              className="peer-placeholder"
              onClick={handlePeerClick}
            >
              {peer.name}
            </div>
          ))}
        </div>
      )}

      {/* Center group */}
      {centerPeers.length > 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col gap-4">
          {centerPeers.map((peer) => (
            <div
              key={peer.id}
              className="peer-placeholder"
              onClick={handlePeerClick}
            >
              {peer.name}
            </div>
          ))}
        </div>
      )}

      {/* Unpositioned peers at bottom center */}
      {unpositionedPeers.length > 0 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
          {unpositionedPeers.map((peer) => (
            <div
              key={peer.id}
              className="peer-placeholder"
              onClick={handlePeerClick}
            >
              {peer.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
