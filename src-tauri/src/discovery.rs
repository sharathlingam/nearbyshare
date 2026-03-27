use crate::state::{Peer, SharedState};
use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};

const SERVICE_TYPE: &str = "_nearshare._tcp.local.";
const SERVICE_PORT: u16 = 7463;

/// Starts mDNS service discovery: registers our service and browses for peers
/// Runs indefinitely, updating the shared state as peers are discovered or lost
pub async fn start_discovery(state: SharedState, our_name: String) {
    // Create mDNS daemon
    let mdns = match ServiceDaemon::new() {
        Ok(daemon) => daemon,
        Err(e) => {
            eprintln!("Failed to create mDNS daemon: {}", e);
            return;
        }
    };

    // Prepare instance name (without .local) and hostname (with .local.)
    let instance_name = our_name.trim_end_matches(".local").to_string();
    let hostname = if our_name.ends_with(".local") {
        our_name.clone()
    } else {
        format!("{}.local.", &our_name)
    };

    // Register our own service
    let service_info = ServiceInfo::new(
        SERVICE_TYPE,
        &instance_name,  // instance name (no .local)
        &hostname,       // hostname (must end with .local.)
        "",              // IPv4 address (empty means auto-detect)
        SERVICE_PORT,
        None,
    );

    if let Ok(service_info) = service_info {
        if let Err(e) = mdns.register(service_info) {
            eprintln!("Failed to register mDNS service: {}", e);
        }
    } else {
        eprintln!("Failed to create service info");
    }

    // Browse for other services
    let receiver = match mdns.browse(SERVICE_TYPE) {
        Ok(receiver) => receiver,
        Err(e) => {
            eprintln!("Failed to browse for services: {}", e);
            return;
        }
    };

    // Process service events in a loop
    loop {
        if let Ok(event) = receiver.recv() {
            match event {
                ServiceEvent::ServiceResolved(info) => {
                    // Ignore ourselves
                    if info.get_fullname().contains(&instance_name) {
                        continue;
                    }

                    // Extract peer information
                    let peer_name = info.get_hostname().trim_end_matches('.').to_string();

                    // Get IP address
                    if let Some(ip_addr) = info.get_addresses().iter().next() {
                        let peer_id = uuid::Uuid::new_v4().to_string();

                        let peer = Peer {
                            id: peer_id.clone(),
                            name: peer_name,
                            ip: ip_addr.to_string(),
                            port: info.get_port(),
                            position: None,
                        };

                        // Add peer to state
                        if let Ok(mut app_state) = state.lock() {
                            app_state.add_peer(peer);
                        }
                    }
                }
                ServiceEvent::ServiceRemoved(_ty, fullname) => {
                    // Ignore ourselves
                    if fullname.contains(&instance_name) {
                        continue;
                    }

                    // Find and remove the peer by matching hostname
                    if let Ok(mut app_state) = state.lock() {
                        let peer_ids_to_remove: Vec<String> = app_state
                            .get_peers()
                            .iter()
                            .filter(|peer| fullname.contains(&peer.name))
                            .map(|peer| peer.id.clone())
                            .collect();

                        for peer_id in peer_ids_to_remove {
                            app_state.remove_peer(&peer_id);
                        }
                    }
                }
                ServiceEvent::SearchStarted(_) => {
                    // Service browsing started
                }
                ServiceEvent::SearchStopped(_) => {
                    // Service browsing stopped
                }
                _ => {
                    // Other events we don't need to handle
                }
            }
        }
    }
}
