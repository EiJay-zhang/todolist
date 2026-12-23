use std::{
    ptr::NonNull,
    sync::{mpsc, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};

use block2::{DynBlock, RcBlock};
use objc2::{
    define_class, msg_send,
    rc::Retained,
    runtime::{Bool, NSObject, NSObjectProtocol, ProtocolObject},
    AllocAnyThread,
};
use objc2_foundation::{NSBundle, NSError, NSString};
use objc2_user_notifications::{
    UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotification,
    UNNotificationPresentationOptions, UNNotificationRequest, UNNotificationResponse,
    UNNotificationSettings, UNNotificationSound, UNUserNotificationCenter,
    UNUserNotificationCenterDelegate,
};

static APP: OnceLock<tauri::AppHandle> = OnceLock::new();

define_class!(
    #[unsafe(super(NSObject))]
    #[name = "TodolistNotificationDelegate"]
    struct NotificationDelegate;

    unsafe impl NSObjectProtocol for NotificationDelegate {}

    unsafe impl UNUserNotificationCenterDelegate for NotificationDelegate {
        #[unsafe(method(userNotificationCenter:willPresentNotification:withCompletionHandler:))]
        fn will_present(
            &self,
            _center: &UNUserNotificationCenter,
            _notification: &UNNotification,
            completion_handler: &DynBlock<dyn Fn(UNNotificationPresentationOptions)>,
        ) {
            completion_handler.call((UNNotificationPresentationOptions::Banner
                | UNNotificationPresentationOptions::List
                | UNNotificationPresentationOptions::Sound,));
        }

        #[unsafe(method(userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:))]
        fn did_receive(
            &self,
            _center: &UNUserNotificationCenter,
            _response: &UNNotificationResponse,
            completion_handler: &DynBlock<dyn Fn()>,
        ) {
            if let Some(app) = APP.get() {
                let handle = app.clone();
                let shown = handle.clone();
                let _ = handle.run_on_main_thread(move || {
                    crate::show_main(&shown);
                });
            }
            completion_handler.call(());
        }
    }
);

impl NotificationDelegate {
    fn new() -> Retained<Self> {
        let this = Self::alloc().set_ivars(());
        unsafe { msg_send![super(this), init] }
    }
}

fn in_app_bundle() -> bool {
    NSBundle::mainBundle().bundleIdentifier().is_some()
}

fn status_label(status: UNAuthorizationStatus) -> &'static str {
    if status == UNAuthorizationStatus::Authorized
        || status == UNAuthorizationStatus::Provisional
        || status == UNAuthorizationStatus::Ephemeral
    {
        "granted"
    } else if status == UNAuthorizationStatus::Denied {
        "denied"
    } else {
        "default"
    }
}

fn ns_error_message(error: *mut NSError) -> Option<String> {
    if error.is_null() {
        None
    } else {
        unsafe { Retained::retain(error) }.map(|err| err.localizedDescription().to_string())
    }
}

pub fn install(app: &tauri::AppHandle) {
    let _ = APP.set(app.clone());
    if !in_app_bundle() {
        log::warn!("skip macOS notification center: process is not an app bundle");
        return;
    }
    let delegate = NotificationDelegate::new();
    let center = UNUserNotificationCenter::currentNotificationCenter();
    center.setDelegate(Some(ProtocolObject::from_ref(&*delegate)));
    std::mem::forget(delegate);
}

pub async fn permission_state() -> String {
    if !in_app_bundle() {
        return "default".to_string();
    }
    tauri::async_runtime::spawn_blocking(|| {
        let (tx, rx) = mpsc::channel();
        let handler = RcBlock::new(move |settings: NonNull<UNNotificationSettings>| {
            let status = unsafe { settings.as_ref() }.authorizationStatus();
            let _ = tx.send(status_label(status).to_string());
        });
        UNUserNotificationCenter::currentNotificationCenter()
            .getNotificationSettingsWithCompletionHandler(&handler);
        rx.recv().unwrap_or_else(|_| "denied".to_string())
    })
    .await
    .unwrap_or_else(|_| "denied".to_string())
}

pub async fn request_permission() -> String {
    let current = permission_state().await;
    if current != "default" {
        return current;
    }
    if !in_app_bundle() {
        return current;
    }
    tauri::async_runtime::spawn_blocking(|| {
        let (tx, rx) = mpsc::channel();
        let handler = RcBlock::new(move |granted: Bool, error: *mut NSError| {
            if let Some(message) = ns_error_message(error) {
                log::warn!("notification authorization failed: {message}");
            }
            let _ = tx.send(granted.as_bool());
        });
        UNUserNotificationCenter::currentNotificationCenter()
            .requestAuthorizationWithOptions_completionHandler(
                UNAuthorizationOptions::Alert | UNAuthorizationOptions::Sound,
                &handler,
            );
        let _ = rx.recv();
    })
    .await
    .ok();
    permission_state().await
}

pub async fn send(title: String, body: String) -> Result<(), String> {
    if permission_state().await != "granted" {
        return Err("notification permission is not granted".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let content = UNMutableNotificationContent::new();
        content.setTitle(&NSString::from_str(&title));
        content.setBody(&NSString::from_str(&body));
        content.setSound(Some(&UNNotificationSound::defaultSound()));

        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|duration| duration.as_nanos())
            .unwrap_or(0);
        let identifier = NSString::from_str(&format!("todolist-{nanos}"));
        let request =
            UNNotificationRequest::requestWithIdentifier_content_trigger(&identifier, &content, None);

        let (tx, rx) = mpsc::channel();
        let handler = RcBlock::new(move |error: *mut NSError| {
            let result = match ns_error_message(error) {
                Some(message) => Err(message),
                None => Ok(()),
            };
            let _ = tx.send(result);
        });
        UNUserNotificationCenter::currentNotificationCenter()
            .addNotificationRequest_withCompletionHandler(&request, Some(&handler));
        rx.recv()
            .unwrap_or_else(|_| Err("notification delivery did not finish".to_string()))
    })
    .await
    .unwrap_or_else(|_| Err("notification delivery failed".to_string()))
}
