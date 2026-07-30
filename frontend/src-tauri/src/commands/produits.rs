use crate::services::ImageService;
use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, CreateProduitImageRequest, CreateProduitRequest, CreatePromotionRequest,
        Produit, ProduitFilter, ProduitListItem, UpdateProduitRequest,
    },
    repositories::{
        base_repository::{Page, Repository},
        produit_repository::ProduitRepository,
    },
    services::log_service::LogService,
};

#[tauri::command]
pub fn get_produits(
    paths: State<'_, AppPaths>,
    params: Option<ProduitFilter>,
) -> Result<ApiResponse<Page<ProduitListItem>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);
    let filter = params.unwrap_or_default();
    let result = repository.search(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn get_produit_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Produit>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);

    let produit = repository
        .find_by_id(id)?
        .ok_or_else(|| "Produit introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: produit,
    })
}

// Compatible avec invoke("get_produit", { id })
#[tauri::command]
pub fn get_produit(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<Produit>, String> {
    get_produit_by_id(paths, id)
}

#[tauri::command]
pub fn get_produit_price_history(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);
    let history = repository.price_history(id)?;

    Ok(ApiResponse {
        success: true,
        data: history,
    })
}

#[tauri::command]
pub fn create_produit(
    paths: State<'_, AppPaths>,
    produit: CreateProduitRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);
    let id = repository.create(&produit)?;
    let _ = LogService::audit(
        &conn,
        None,
        "PRODUCTS",
        "CREATE",
        Some(id),
        Some(produit.nom.trim()),
    );

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn update_produit(
    paths: State<'_, AppPaths>,
    id: i32,
    mut produit: UpdateProduitRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    produit.id = id;

    let repository = ProduitRepository::new(&conn);
    repository.update(&produit)?;
    let _ = LogService::audit(
        &conn,
        None,
        "PRODUCTS",
        "UPDATE",
        Some(id),
        Some(produit.nom.trim()),
    );

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_produit(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);
    let actif = repository.toggle_active(id)?;
    let _ = LogService::audit(
        &conn,
        None,
        "PRODUCTS",
        "TOGGLE_ACTIVE",
        Some(id),
        Some(if actif {
            "Produit activé"
        } else {
            "Produit désactivé"
        }),
    );

    Ok(ApiResponse {
        success: true,
        data: actif,
    })
}

#[tauri::command]
pub fn remove_produit(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);
    repository.remove(id)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn copy_product_image(
    paths: State<'_, AppPaths>,
    source_path: String,
    reference: String,
) -> Result<ApiResponse<String>, String> {
    let image_path =
        ImageService::copy_product_image(&source_path, &reference, &paths.products_images_dir)?;

    Ok(ApiResponse {
        success: true,
        data: image_path,
    })
}

#[tauri::command]
pub fn add_produit_image(
    paths: State<'_, AppPaths>,
    produit_id: i32,
    image_path: String,
    is_principal: Option<bool>,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);

    let image_id = repository.add_image(
        produit_id,
        &CreateProduitImageRequest {
            image_path,
            ordre: None,
            is_principal,
        },
    )?;

    Ok(ApiResponse {
        success: true,
        data: image_id,
    })
}

#[tauri::command]
pub fn update_produit_promotion(
    paths: State<'_, AppPaths>,
    produit_id: i32,
    promotion: Option<CreatePromotionRequest>,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = ProduitRepository::new(&conn);

    repository.deactivate_promotions(produit_id)?;

    if let Some(mut promotion) = promotion {
        promotion.active = Some(true);

        repository.add_promotion(produit_id, &promotion)?;
    }

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
