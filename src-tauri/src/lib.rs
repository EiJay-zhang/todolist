#[cfg(desktop)]
use tauri::{
    Manager, RunEvent, WindowEvent,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;

#[cfg(target_os = "macos")]
mod macos_notifications;

#[tauri::command]
async fn notification_permission() -> String {
    #[cfg(target_os = "macos")]
    {
        macos_notifications::permission_state().await
    }
    #[cfg(not(target_os = "macos"))]
    {
        "granted".to_string()
    }
}

#[tauri::command]
async fn request_notification_permission() -> String {
    #[cfg(target_os = "macos")]
    {
        macos_notifications::request_permission().await
    }
    #[cfg(not(target_os = "macos"))]
    {
        "granted".to_string()
    }
}

#[tauri::command]
async fn notify_desktop(title: String, body: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos_notifications::send(title, body).await
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (title, body);
        Err("use plugin".to_string())
    }
}

#[cfg(desktop)]
pub(crate) fn show_main<R: tauri::Runtime>(app: &tauri::AppHandle<R>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg(desktop)]
fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "打开", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &quit])?;
    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| tauri::Error::AssetNotFound("tray icon".into()))?;

    TrayIconBuilder::new()
        .icon(icon)
        .tooltip("私人记事")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

#[tauri::command]
async fn save_export(app: tauri::AppHandle, filename: String, bytes: Vec<u8>) -> Result<(), String> {
    #[cfg(desktop)]
    {
        let Some(path) = app
            .dialog()
            .file()
            .set_file_name(&filename)
            .blocking_save_file()
        else {
            return Ok(());
        };
        let path = path.into_path().map_err(|error| error.to_string())?;
        std::fs::write(path, bytes).map_err(|error| error.to_string())
    }
    #[cfg(mobile)]
    {
        let _ = (app, filename, bytes);
        Err("手机上请使用系统分享保存文件".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_http::init());

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        show_main(app);
    }));

    builder
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            #[cfg(desktop)]
            {
                setup_tray(app)?;
            }
            #[cfg(target_os = "macos")]
            {
                macos_notifications::install(app.handle());
                tauri::async_runtime::spawn(async {
                    let _ = macos_notifications::request_permission().await;
                });
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(desktop)]
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            #[cfg(mobile)]
            {
                let _ = (window, event);
            }
        })
        .invoke_handler(tauri::generate_handler![
            save_export,
            notification_permission,
            request_notification_permission,
            notify_desktop
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            #[cfg(desktop)]
            if let RunEvent::Reopen {
                has_visible_windows,
                ..
            } = event
            {
                if !has_visible_windows {
                    show_main(app);
                }
            }
            #[cfg(mobile)]
            {
                let _ = (app, event);
            }
        });
}
