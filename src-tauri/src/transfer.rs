use crate::state::{SharedState, TransferState};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use tokio::fs::File;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

const TRANSFER_PORT: u16 = 7463;
const CHUNK_SIZE: usize = 64 * 1024; // 64KB

/// Header containing file metadata, sent as JSON before file transfer
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransferHeader {
    /// Name of the file being transferred
    pub filename: String,
    /// Size of the file in bytes
    pub filesize: u64,
    /// SHA256 checksum of the file (hex string)
    pub checksum: String,
}

/// Computes SHA256 checksum of a file and returns hex string
pub async fn compute_checksum(path: &str) -> Result<String, String> {
    let mut file = File::open(path)
        .await
        .map_err(|e| format!("Failed to open file for checksum: {}", e))?;

    let mut hasher = Sha256::new();
    let mut buffer = vec![0u8; CHUNK_SIZE];

    loop {
        let n = file
            .read(&mut buffer)
            .await
            .map_err(|e| format!("Failed to read file for checksum: {}", e))?;

        if n == 0 {
            break;
        }

        hasher.update(&buffer[..n]);
    }

    let result = hasher.finalize();
    Ok(result.iter().map(|b| format!("{:02x}", b)).collect())
}

/// Starts a TCP receiver to accept incoming file transfers
/// Runs indefinitely, spawning a task for each incoming connection
pub async fn start_receiver(state: SharedState) {
    let listener = match TcpListener::bind(format!("0.0.0.0:{}", TRANSFER_PORT)).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("Failed to bind TCP listener: {}", e);
            return;
        }
    };

    loop {
        match listener.accept().await {
            Ok((socket, addr)) => {
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = handle_receive(socket, state_clone, addr.to_string()).await {
                        eprintln!("Error handling receive: {}", e);
                    }
                });
            }
            Err(e) => {
                eprintln!("Failed to accept connection: {}", e);
            }
        }
    }
}

/// Handles receiving a file from a connected peer
async fn handle_receive(
    mut socket: TcpStream,
    state: SharedState,
    peer_addr: String,
) -> Result<(), String> {
    // Read the header (newline-terminated JSON)
    let mut reader = BufReader::new(&mut socket);
    let mut header_line = String::new();
    reader
        .read_line(&mut header_line)
        .await
        .map_err(|e| format!("Failed to read header: {}", e))?;

    let header: TransferHeader =
        serde_json::from_str(&header_line).map_err(|e| format!("Failed to parse header: {}", e))?;

    let peer_id = peer_addr.clone();
    let filename = header.filename.clone();
    let filesize = header.filesize;
    let expected_checksum = header.checksum.clone();

    // Update state to Receiving
    if let Ok(mut app_state) = state.lock() {
        app_state.update_transfer(
            peer_id.clone(),
            TransferState::Receiving {
                peer_id: peer_id.clone(),
                filename: filename.clone(),
                progress: 0.0,
            },
        );
    }

    // Determine download path
    let home_dir = dirs::home_dir().ok_or("Failed to get home directory")?;
    let download_path = home_dir.join("Downloads").join(&filename);

    // Create the file
    let mut output_file = File::create(&download_path)
        .await
        .map_err(|e| format!("Failed to create output file: {}", e))?;

    // Read file data in chunks
    let mut total_received: u64 = 0;
    let mut buffer = vec![0u8; CHUNK_SIZE];

    while total_received < filesize {
        let remaining = filesize - total_received;
        let to_read = std::cmp::min(remaining as usize, CHUNK_SIZE);

        let n = reader
            .read(&mut buffer[..to_read])
            .await
            .map_err(|e| format!("Failed to read file data: {}", e))?;

        if n == 0 {
            return Err("Connection closed before file transfer completed".to_string());
        }

        output_file
            .write_all(&buffer[..n])
            .await
            .map_err(|e| format!("Failed to write to file: {}", e))?;

        total_received += n as u64;

        // Update progress
        let progress = (total_received as f32 / filesize as f32) * 100.0;
        if let Ok(mut app_state) = state.lock() {
            app_state.update_transfer(
                peer_id.clone(),
                TransferState::Receiving {
                    peer_id: peer_id.clone(),
                    filename: filename.clone(),
                    progress,
                },
            );
        }
    }

    // Flush and close file
    output_file
        .flush()
        .await
        .map_err(|e| format!("Failed to flush file: {}", e))?;
    drop(output_file);

    // Verify checksum
    let actual_checksum = compute_checksum(download_path.to_str().unwrap_or(""))
        .await
        .map_err(|e| format!("Failed to compute checksum: {}", e))?;

    if actual_checksum != expected_checksum {
        // Checksum mismatch - mark as failed
        if let Ok(mut app_state) = state.lock() {
            app_state.update_transfer(
                peer_id.clone(),
                TransferState::Failed {
                    peer_id: peer_id.clone(),
                    reason: "Checksum verification failed".to_string(),
                },
            );
        }
        return Err("Checksum verification failed".to_string());
    }

    // Success - mark as done
    if let Ok(mut app_state) = state.lock() {
        app_state.update_transfer(peer_id.clone(), TransferState::Done { peer_id });
    }

    Ok(())
}

/// Sends a file to a peer over TCP
/// Returns Ok(()) on success or Err with error message
pub async fn send_file(
    peer_ip: String,
    peer_port: u16,
    file_path: String,
    state: SharedState,
) -> Result<(), String> {
    // Open the file
    let mut file = File::open(&file_path)
        .await
        .map_err(|e| format!("Failed to open file: {}", e))?;

    // Get file metadata
    let metadata = file
        .metadata()
        .await
        .map_err(|e| format!("Failed to get file metadata: {}", e))?;
    let filesize = metadata.len();

    // Extract filename
    let filename = PathBuf::from(&file_path)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or("Invalid filename")?
        .to_string();

    // Compute checksum
    let checksum = compute_checksum(&file_path).await?;

    // Create header
    let header = TransferHeader {
        filename: filename.clone(),
        filesize,
        checksum,
    };

    // Connect to peer
    let peer_addr = format!("{}:{}", peer_ip, peer_port);
    let mut socket = TcpStream::connect(&peer_addr)
        .await
        .map_err(|e| format!("Failed to connect to peer: {}", e))?;

    let peer_id = peer_addr.clone();

    // Update state to Sending
    if let Ok(mut app_state) = state.lock() {
        app_state.update_transfer(
            peer_id.clone(),
            TransferState::Sending {
                peer_id: peer_id.clone(),
                progress: 0.0,
            },
        );
    }

    // Send header as newline-terminated JSON
    let header_json =
        serde_json::to_string(&header).map_err(|e| format!("Failed to serialize header: {}", e))?;
    socket
        .write_all(format!("{}\n", header_json).as_bytes())
        .await
        .map_err(|e| format!("Failed to send header: {}", e))?;

    // Send file data in chunks
    let mut total_sent: u64 = 0;
    let mut buffer = vec![0u8; CHUNK_SIZE];

    loop {
        let n = file
            .read(&mut buffer)
            .await
            .map_err(|e| format!("Failed to read file: {}", e))?;

        if n == 0 {
            break;
        }

        socket
            .write_all(&buffer[..n])
            .await
            .map_err(|e| format!("Failed to send data: {}", e))?;

        total_sent += n as u64;

        // Update progress
        let progress = (total_sent as f32 / filesize as f32) * 100.0;
        if let Ok(mut app_state) = state.lock() {
            app_state.update_transfer(
                peer_id.clone(),
                TransferState::Sending {
                    peer_id: peer_id.clone(),
                    progress,
                },
            );
        }
    }

    // Flush and close
    socket
        .flush()
        .await
        .map_err(|e| format!("Failed to flush socket: {}", e))?;

    // Mark as done
    if let Ok(mut app_state) = state.lock() {
        app_state.update_transfer(peer_id.clone(), TransferState::Done { peer_id });
    }

    Ok(())
}
