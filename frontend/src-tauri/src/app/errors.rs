#![allow(dead_code)]

pub type AppResult<T> = Result<T, String>;

pub fn internal_error(error: impl ToString) -> String {
    error.to_string()
}

pub fn validation_error(message: &str) -> String {
    message.to_string()
}

pub fn not_found(message: &str) -> String {
    message.to_string()
}

pub fn unauthorized(message: &str) -> String {
    message.to_string()
}

pub fn conflict(message: &str) -> String {
    message.to_string()
}
