#![allow(dead_code)]

use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct Page<T> {
    pub data: Vec<T>,
    pub total: i32,
    pub page: u32,
    pub page_size: u32,
}

pub trait Repository<T, CreateDto, UpdateDto> {
    fn create(&self, data: &CreateDto) -> Result<i32, String>;

    fn update(&self, data: &UpdateDto) -> Result<(), String>;

    fn find_by_id(&self, id: i32) -> Result<Option<T>, String>;

    fn find_all(&self) -> Result<Vec<T>, String>;

    fn soft_delete(&self, id: i32) -> Result<(), String>;

    fn remove(&self, id: i32) -> Result<(), String>;
}

pub fn calc_total_pages(total: i32, page_size: u32) -> i32 {
    if page_size == 0 {
        return 1;
    }

    let pages = (total as f64 / page_size as f64).ceil() as i32;

    if pages <= 0 {
        1
    } else {
        pages
    }
}
