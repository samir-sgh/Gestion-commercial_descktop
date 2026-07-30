#![allow(dead_code)]

pub fn generate_numero(prefix: &str, id: i64) -> String {
    format!("{}-{:06}", prefix, id)
}
