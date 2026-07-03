use std::process::{Command, Child, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::AppHandle;

static SERVER_PROCESS: std::sync::OnceLock<Arc<Mutex<Option<Child>>>> = std::sync::OnceLock::new();

fn get_app_dir(_app: &AppHandle) -> std::path::PathBuf {
    // Resources are placed next to the exe by Tauri
    std::env::current_exe()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

fn find_node() -> String {
    // Check common Node.js install paths on Windows
    let candidates = vec![
        "C:\\Program Files\\nodejs\\node.exe",
        "C:\\Program Files (x86)\\nodejs\\node.exe",
        "node.exe",
        "node",
    ];
    for c in candidates {
        if std::path::Path::new(c).exists() {
            return c.to_string();
        }
    }
    "node".to_string()
}

fn find_npm() -> String {
    let candidates = vec![
        "C:\\Program Files\\nodejs\\npm.cmd",
        "C:\\Program Files (x86)\\nodejs\\npm.cmd",
        "npm.cmd",
        "npm",
    ];
    for c in candidates {
        if std::path::Path::new(c).exists() {
            return c.to_string();
        }
    }
    "npm".to_string()
}

fn ensure_dependencies(app_dir: &std::path::Path) {
    let node_modules = app_dir.join("node_modules");
    if !node_modules.exists() {
        log::info!("[Omnicentric] node_modules missing — running npm install...");
        let npm = find_npm();
        let status = Command::new(&npm)
            .args(["install", "--production", "--prefer-offline"])
            .current_dir(app_dir)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
        match status {
            Ok(s) if s.success() => log::info!("[Omnicentric] npm install completed."),
            Ok(s) => log::error!("[Omnicentric] npm install exited with: {}", s),
            Err(e) => log::error!("[Omnicentric] npm install failed: {e}"),
        }
    }
}

fn start_nextjs_server(app_dir: &std::path::Path) {
    let server_arc = SERVER_PROCESS.get_or_init(|| Arc::new(Mutex::new(None)));

    if server_arc.lock().unwrap().is_some() {
        return;
    }

    let node = find_node();

    // next.cmd or next binary
    let next_cmd = app_dir.join("node_modules").join(".bin").join("next.cmd");
    let next_path = if next_cmd.exists() {
        next_cmd.to_string_lossy().to_string()
    } else {
        app_dir.join("node_modules").join(".bin").join("next")
            .to_string_lossy().to_string()
    };

    log::info!("[Omnicentric] Starting Next.js server: {} {} start", node, next_path);

    let child = Command::new(&node)
        .arg(&next_path)
        .arg("start")
        .arg("--port")
        .arg("3000")
        .current_dir(app_dir)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();

    match child {
        Ok(c) => {
            *server_arc.lock().unwrap() = Some(c);
            log::info!("[Omnicentric] Next.js server process spawned.");
        }
        Err(e) => log::error!("[Omnicentric] Failed to spawn Next.js server: {e}"),
    }
}

fn wait_for_server(timeout_secs: u64) {
    let attempts = timeout_secs * 2; // 500ms each
    for i in 0..attempts {
        std::thread::sleep(Duration::from_millis(500));
        // Simple TCP connect check to port 3000
        if let Ok(_) = std::net::TcpStream::connect_timeout(
            &"127.0.0.1:3000".parse().unwrap(),
            Duration::from_millis(400),
        ) {
            log::info!("[Omnicentric] Server ready on :3000 after {}ms", i * 500);
            return;
        }
    }
    log::warn!("[Omnicentric] Timed out waiting for server — WebView will retry.");
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .setup(|app| {
            let app_dir = get_app_dir(app.handle());
            log::info!("[Omnicentric] App dir: {}", app_dir.display());

            std::thread::spawn(move || {
                ensure_dependencies(&app_dir);
                start_nextjs_server(&app_dir);
                wait_for_server(60);
                log::info!("[Omnicentric] Startup sequence complete.");
            });

            Ok(())
        })
        .on_window_event(|_window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(server) = SERVER_PROCESS.get() {
                    if let Ok(mut guard) = server.lock() {
                        if let Some(ref mut child) = *guard {
                            let _ = child.kill();
                            log::info!("[Omnicentric] Next.js server killed.");
                        }
                        *guard = None;
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
