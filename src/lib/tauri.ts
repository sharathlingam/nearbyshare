import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// TypeScript types mirroring Rust structs

export type PeerPosition = "Left" | "Right" | "Center";

export interface Peer {
  id: string;
  name: string;
  ip: string;
  port: number;
  position: PeerPosition | null;
}

export type TransferState =
  | { kind: "Idle" }
  | { kind: "Sending"; peer_id: string; progress: number }
  | { kind: "Receiving"; peer_id: string; filename: string; progress: number }
  | { kind: "Done"; peer_id: string }
  | { kind: "Failed"; peer_id: string; reason: string };

// Tauri command wrappers

export async function getPeers(): Promise<Peer[]> {
  return await invoke<Peer[]>("get_peers");
}

export async function sendFileToPeer(
  peerIp: string,
  peerPort: number,
  filePath: string
): Promise<void> {
  await invoke<void>("send_file_to_peer", {
    peerIp,
    peerPort,
    filePath,
  });
}

// Event listener for transfer updates

export interface TransferUpdatePayload {
  peer_id: string;
  state: TransferState;
}

export async function onTransferUpdate(
  callback: (payload: TransferUpdatePayload) => void
): Promise<UnlistenFn> {
  return await listen<TransferUpdatePayload>("transfer-update", (event) => {
    callback(event.payload);
  });
}
