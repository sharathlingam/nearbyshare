use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};

// Position of a peer relative to the user's screen
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum PeerPosition {
    Left,
    Right,
    Center,
}

// Represents a peer device discovered on the network
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Peer {
    pub id: String,
    pub name: String,
    pub ip: String,
    pub port: u16,
    pub position: Option<PeerPosition>,
}

// Tracks the state of an active or completed transfer
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum TransferState {
    Idle,
    Sending {
        peer_id: String,
        progress: f32,
    },
    Receiving {
        peer_id: String,
        filename: String,
        progress: f32,
    },
    Done {
        peer_id: String,
    },
    Failed {
        peer_id: String,
        reason: String,
    },
}

// Central app state shared across async tasks
#[derive(Debug)]
pub struct AppState {
    pub peers: HashMap<String, Peer>,
    pub transfers: HashMap<String, TransferState>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            peers: HashMap::new(),
            transfers: HashMap::new(),
        }
    }

    pub fn add_peer(&mut self, peer: Peer) {
        self.peers.insert(peer.id.clone(), peer);
    }

    pub fn remove_peer(&mut self, id: &str) {
        self.peers.remove(id);
    }

    pub fn get_peers(&self) -> Vec<&Peer> {
        self.peers.values().collect()
    }

    pub fn update_transfer(&mut self, peer_id: String, state: TransferState) {
        self.transfers.insert(peer_id, state);
    }
}

// Shared handle to AppState, safe across threads
pub type SharedState = Arc<Mutex<AppState>>;
