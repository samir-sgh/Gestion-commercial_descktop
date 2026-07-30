use std::path::{Path, PathBuf};

use crate::utils::{copy_file, ensure_dir, extension};

pub struct ImageService;

impl ImageService {
    pub fn sanitize_name(value: &str) -> String {
        value
            .trim()
            .replace("/", "_")
            .replace("\\", "_")
            .replace(":", "_")
            .replace("*", "_")
            .replace("?", "_")
            .replace("\"", "_")
            .replace("<", "_")
            .replace(">", "_")
            .replace("|", "_")
            .replace(" ", "_")
    }

    pub fn copy_product_image(
        source_path: &str,
        reference: &str,
        products_images_dir: &PathBuf,
    ) -> Result<String, String> {
        let source = Path::new(source_path);

        if !source.exists() {
            return Err("Image introuvable".to_string());
        }

        ensure_dir(products_images_dir)?;

        let ext = extension(source).unwrap_or_else(|| "png".to_string());

        let safe_reference = Self::sanitize_name(reference);

        if safe_reference.is_empty() {
            return Err("Référence requise avant d'importer l'image".to_string());
        }

        let timestamp = chrono::Utc::now().timestamp_millis();

        let file_name = format!("{}_{}.{}", safe_reference, timestamp, ext);

        let destination = products_images_dir.join(file_name);

        copy_file(source, &destination)?;

        Ok(destination.to_string_lossy().to_string())
    }
}
