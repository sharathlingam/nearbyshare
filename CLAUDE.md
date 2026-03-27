Read CLAUDE.md first.

We are building the frontend store and Tauri bindings.
This is session 5. Only touch these files:
- src/store/peers.ts
- src/lib/tauri.ts

Context:
- Tauri commands available: get_peers, send_file_to_peer
- Peer type has: id, name, ip, port, position (Left/Right/Center | null)
- TransferState variants: Idle, Sending, Receiving, Done, Failed

1. In src/lib/tauri.ts:
   Create typed wrappers around Tauri invoke and event listener.
   
   - Define TypeScript types mirroring Rust structs:
     PeerPosition: "Left" | "Right" | "Center"
     Peer: { id: string, name: string, ip: string, 
             port: number, position: PeerPosition | null }
     TransferState: union type covering all variants
     (Idle, Sending, Receiving, Done, Failed) each as 
     a discriminated union with a `kind` field
   
   - Export typed functions:
     getPeers(): Promise<Peer[]>
     sendFileToPeer(peerIp: string, peerPort: number, 
                   filePath: string): Promise<void>
   
   - Export an onTransferUpdate(cb) listener using
     Tauri's event system (listen from @tauri-apps/api/event)

2. In src/store/peers.ts:
   Create a Zustand store with:
   
   State:
   - peers: Peer[]
   - transfers: Record<string, TransferState>
   - overlayVisible: boolean
   
   Actions:
   - fetchPeers(): calls getPeers() and updates peers
   - sendFile(peerId: string, filePath: string): 
     finds peer by id, calls sendFileToPeer()
   - setOverlayVisible(visible: boolean)
   - startTransferListener(): calls onTransferUpdate 
     and updates transfers in state
   
   Poll peers every 3 seconds using setInterval 
   inside a startPolling() action.

Use @tauri-apps/api/core for invoke.
Use @tauri-apps/api/event for listen.
No any types — fully typed throughout.
Keep files small and focused.
