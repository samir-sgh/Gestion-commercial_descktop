#![allow(dead_code)]

use std::fs;
use std::path::{Path, PathBuf};

pub fn ensure_dir(path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|e| e.to_string())
}

pub fn file_exists(path: &Path) -> bool {
    path.exists()
}

pub fn copy_file(from: &Path, to: &Path) -> Result<(), String> {
    fs::copy(from, to).map_err(|e| e.to_string())?;

    Ok(())
}

pub fn filename(path: &Path) -> Option<String> {
    path.file_name().map(|x| x.to_string_lossy().to_string())
}

pub fn extension(path: &Path) -> Option<String> {
    path.extension().map(|x| x.to_string_lossy().to_string())
}

pub fn join(base: &Path, child: &str) -> PathBuf {
    base.join(child)
}
