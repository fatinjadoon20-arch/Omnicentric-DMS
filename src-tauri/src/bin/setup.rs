use std::env;
use std::fs;
use std::path::PathBuf;

const APP_BINARY: &[u8] = include_bytes!("../../../Omnicentric-DMS-Enterprise-Hub.exe");

fn main() {
    println!("===============================================================================");
    println!("            OMNICENTRIC DMS - ENTERPRISE DISTRIBUTION HUB SETUP");
    println!("===============================================================================\n");
    println!("Welcome to the Omnicentric DMS Setup Wizard (v2.4.0).\n");
    println!("Extracting and installing Omnicentric DMS Enterprise Hub...\n");

    // 1. Locate Desktop directory (handling OneDrive Desktop)
    let user_profile = env::var("USERPROFILE").unwrap_or_else(|_| "C:\\Users\\fatin".to_string());
    let onedrive_desktop = PathBuf::from(&user_profile).join("OneDrive").join("Desktop");
    let desktop_dir = if onedrive_desktop.exists() {
        onedrive_desktop
    } else {
        PathBuf::from(&user_profile).join("Desktop")
    };

    let _ = fs::create_dir_all(&desktop_dir);
    let desktop_shortcut = desktop_dir.join("Omnicentric DMS.exe");
    println!("[1/2] Installing application to Desktop: {:?}", desktop_shortcut);
    match fs::write(&desktop_shortcut, APP_BINARY) {
        Ok(_) => println!("      -> Desktop installation successful!"),
        Err(e) => println!("[ERROR] Failed to write to Desktop: {}", e),
    }

    // 2. Locate Start Menu
    if let Ok(app_data) = env::var("APPDATA") {
        let start_menu_dir = PathBuf::from(app_data)
            .join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs");
        let _ = fs::create_dir_all(&start_menu_dir);
        let start_shortcut = start_menu_dir.join("Omnicentric DMS.exe");
        println!("[2/2] Registering Start Menu shortcut: {:?}", start_shortcut);
        match fs::write(&start_shortcut, APP_BINARY) {
            Ok(_) => println!("      -> Start Menu registration successful!"),
            Err(e) => println!("[ERROR] Failed to write to Start Menu: {}", e),
        }
    }

    println!("\n===============================================================================");
    println!("                       INSTALLATION COMPLETED SUCCESSFULLY!");
    println!("===============================================================================\n");
    println!("Omnicentric DMS v2.4.0 is now installed! Launching enterprise runtime...\n");

    let _ = std::process::Command::new(&desktop_shortcut).spawn();
}
