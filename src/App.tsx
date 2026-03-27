import { useEffect } from "react";
import { Overlay } from "./components/Overlay";
import { usePeersStore } from "./store/peers";
import "./App.css";

function App() {
  const startPolling = usePeersStore((state) => state.startPolling);
  const startTransferListener = usePeersStore(
    (state) => state.startTransferListener
  );

  useEffect(() => {
    // Start polling for peers
    startPolling();

    // Start listening for transfer updates
    startTransferListener();

    // Register global hotkey: CmdOrCtrl+Shift+Space
    const setupHotkey = async () => {
      try {
        const { register } = await import("@tauri-apps/plugin-global-shortcut");
        await register("CmdOrCtrl+Shift+Space", () => {
          // Use functional update to avoid stale closure
          usePeersStore.setState((state) => ({
            overlayVisible: !state.overlayVisible,
          }));
        });
      } catch (error) {
        console.error("Failed to register hotkey:", error);
      }
    };

    setupHotkey();

    // Cleanup function
    return () => {
      // Note: startPolling should return a cleanup function
      // but for now we're not cleaning up the interval
    };
  }, [startPolling, startTransferListener]);

  return (
    <>
      <Overlay />
      <main className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            Files Sharer
          </h1>
          <p className="text-gray-600">
            Press <kbd className="px-2 py-1 bg-gray-200 rounded">Cmd/Ctrl</kbd>{" "}
            + <kbd className="px-2 py-1 bg-gray-200 rounded">Shift</kbd> +{" "}
            <kbd className="px-2 py-1 bg-gray-200 rounded">Space</kbd> to open
          </p>
        </div>
      </main>
    </>
  );
}

export default App;
