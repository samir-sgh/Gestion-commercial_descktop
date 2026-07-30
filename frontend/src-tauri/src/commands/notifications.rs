use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    repositories::notification_repository::{
        CreateNotificationRequest, NotificationRepository, SendMessageRequest,
    },
};

#[tauri::command]
pub fn get_notifications_center(
    paths: State<'_, AppPaths>,
    user_id: Option<i32>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: NotificationRepository::new(&conn).center(user_id)?,
    })
}

#[tauri::command]
pub fn create_notification(
    paths: State<'_, AppPaths>,
    data: CreateNotificationRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: NotificationRepository::new(&conn).create_notification(&data)?,
    })
}

#[tauri::command]
pub fn mark_notification_read(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    NotificationRepository::new(&conn).mark_notification_read(id)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn send_internal_message(
    paths: State<'_, AppPaths>,
    data: SendMessageRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: NotificationRepository::new(&conn).send_message(&data)?,
    })
}

#[tauri::command]
pub fn mark_internal_message_read(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    NotificationRepository::new(&conn).mark_message_read(id)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
