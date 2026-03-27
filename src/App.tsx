import { useEffect } from "react";
import { Overlay } from "./components/Overlay";
import { usePeersStore } from "./store/peers";
import "./App.css";

function App() {
  const startPolling = usePeersStore((state) => state.startPolling);
  const startTransferListener = usePeersStore(
    (state) => state.startTransferListener
  );
  const setOverlayVisible = usePeersStore((state) => state.setOverlayVisible);

  useEffect(() => {
    // Start polling for peers (returns cleanup function)
    const cleanupPolling = startPolling();

    // Start listening for transfer updates
    startTransferListener();

    // Optionally try to register global hotkey: F9
    const setupHotkey = async () => {
      try {
        const { register } = await import("@tauri-apps/plugin-global-shortcut");
        await register("F9", () => {
          // Use functional update to avoid stale closure
          usePeersStore.setState((state) => ({
            overlayVisible: !state.overlayVisible,
          }));
        });
      } catch (error) {
        console.log("Global hotkey not available, use the button instead");
      }
    };

    setupHotkey();

    // Cleanup function
    return () => {
      cleanupPolling();
    };
  }, [startPolling, startTransferListener]);

  const handleOpenOverlay = () => {
    setOverlayVisible(true);
  };

  return (
    <>
      <Overlay />
      <main className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-6">
            Files Sharer
          </h1>
          <button
            onClick={handleOpenOverlay}
            className="px-8 py-4 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg shadow-lg transition-colors duration-200"
          >
            Share Files
          </button>
          <p className="text-gray-500 text-sm mt-4">
            Or press <kbd className="px-2 py-1 bg-gray-200 rounded text-xs">F9</kbd> (if available)
          </p>
        </div>
      </main>
    </>
  );
}

export default App;
