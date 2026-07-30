#![allow(dead_code)]

use crate::utils::BARCODE_PREFIX;

pub struct BarcodeService;

impl BarcodeService {
    pub fn generate_from_id(id: i32) -> String {
        format!("{}{:010}", BARCODE_PREFIX, id)
    }

    pub fn validate(code: &str) -> bool {
        let value = code.trim();
        !value.is_empty() && value.len() >= 6
    }
}
