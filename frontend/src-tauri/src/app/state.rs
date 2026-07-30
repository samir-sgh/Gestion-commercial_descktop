use std::path::PathBuf;

#[derive(Clone, Debug)]
#[allow(dead_code)]
pub struct AppPaths {
    pub app_dir: PathBuf,
    pub db_path: PathBuf,
    pub products_images_dir: PathBuf,
    pub backups_dir: PathBuf,
    pub exports_dir: PathBuf,
    pub reports_dir: PathBuf,
    pub logs_dir: PathBuf,
    pub temp_dir: PathBuf,
}
