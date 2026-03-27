import { create } from "zustand";
import {
  getPeers,
  sendFileToPeer,
  onTransferUpdate,
  type Peer,
  type TransferState,
} from "../lib/tauri";

interface PeersStore {
  // State
  peers: Peer[];
  transfers: Record<string, TransferState>;
  overlayVisible: boolean;

  // Actions
  fetchPeers: () => Promise<void>;
  sendFile: (peerId: string, filePath: string) => Promise<void>;
  setOverlayVisible: (visible: boolean) => void;
  startTransferListener: () => Promise<void>;
  startPolling: () => () => void; // Returns cleanup function
}

export const usePeersStore = create<PeersStore>((set, get) => ({
  // Initial state
  peers: [],
  transfers: {},
  overlayVisible: false,

  // Fetch peers from backend
  fetchPeers: async () => {
    try {
      const peers = await getPeers();
      set({ peers });
    } catch (error) {
      console.error("Failed to fetch peers:", error);
    }
  },

  // Send file to a specific peer
  sendFile: async (peerId: string, filePath: string) => {
    const { peers } = get();
    const peer = peers.find((p) => p.id === peerId);

    if (!peer) {
      console.error(`Peer with id ${peerId} not found`);
      return;
    }

    try {
      await sendFileToPeer(peer.ip, peer.port, filePath);
    } catch (error) {
      console.error("Failed to send file:", error);
    }
  },

  // Set overlay visibility
  setOverlayVisible: (visible: boolean) => {
    set({ overlayVisible: visible });
  },

  // Start listening for transfer updates
  startTransferListener: async () => {
    try {
      await onTransferUpdate((payload) => {
        set((state) => ({
          transfers: {
            ...state.transfers,
            [payload.peer_id]: payload.state,
          },
        }));
      });
    } catch (error) {
      console.error("Failed to start transfer listener:", error);
    }
  },

  // Start polling peers every 3 seconds
  startPolling: () => {
    const { fetchPeers } = get();

    // Initial fetch
    fetchPeers();

    // Poll every 3 seconds and return cleanup function
    const intervalId = setInterval(() => {
      fetchPeers();
    }, 3000);

    // Return cleanup function
    return () => clearInterval(intervalId);
  },
}));
