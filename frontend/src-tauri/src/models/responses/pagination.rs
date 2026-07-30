use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct Pagination {
    pub total: i32,
    pub page: i32,

    #[serde(rename = "totalPages")]
    pub total_pages: i32,
}

#[derive(Debug, Serialize)]
pub struct PaginatedResponse<T> {
    pub data: Vec<T>,
    pub pagination: Pagination,
}
