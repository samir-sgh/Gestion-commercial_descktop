#![allow(dead_code)]

use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct CreatedId {
    pub id: i32,
}
