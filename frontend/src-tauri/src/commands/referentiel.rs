use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, Categorie, CreateCategorieRequest, CreateDepotEmplacementRequest,
        CreateDepotRequest, CreateMarqueRequest, Depot, DepotEmplacement, DepotEmplacementFilter,
        Fournisseur, Marque, Unite, UpdateDepotEmplacementRequest,
    },
    repositories::{
        base_repository::Repository, categorie_repository::CategorieRepository,
        depot_repository::DepotRepository, emplacement_repository::EmplacementRepository,
        fournisseur_repository::FournisseurRepository, marque_repository::MarqueRepository,
        unite_repository::UniteRepository,
    },
};

#[tauri::command]
pub fn get_categories(paths: State<'_, AppPaths>) -> Result<ApiResponse<Vec<Categorie>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = CategorieRepository::new(&conn);

    let categories = repository
        .find_all()?
        .into_iter()
        .filter(|categorie| categorie.actif)
        .collect();

    Ok(ApiResponse {
        success: true,
        data: categories,
    })
}

#[tauri::command]
pub fn get_marques(paths: State<'_, AppPaths>) -> Result<ApiResponse<Vec<Marque>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = MarqueRepository::new(&conn);
    let marques = repository.find_active()?;

    Ok(ApiResponse {
        success: true,
        data: marques,
    })
}

#[tauri::command]
pub fn get_unites(paths: State<'_, AppPaths>) -> Result<ApiResponse<Vec<Unite>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = UniteRepository::new(&conn);
    let unites = repository.find_active()?;

    Ok(ApiResponse {
        success: true,
        data: unites,
    })
}

#[tauri::command]
pub fn get_depots(paths: State<'_, AppPaths>) -> Result<ApiResponse<Vec<Depot>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = DepotRepository::new(&conn);
    let depots = repository.find_active()?;

    Ok(ApiResponse {
        success: true,
        data: depots,
    })
}

#[tauri::command]
pub fn get_depot_emplacements(
    paths: State<'_, AppPaths>,
    params: Option<DepotEmplacementFilter>,
) -> Result<ApiResponse<Vec<DepotEmplacement>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = EmplacementRepository::new(&conn);
    let result = repository.list(&params.unwrap_or_default())?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn get_fournisseurs_actifs(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<Fournisseur>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = FournisseurRepository::new(&conn);
    let fournisseurs = repository.find_active()?;

    Ok(ApiResponse {
        success: true,
        data: fournisseurs,
    })
}

#[tauri::command]
pub fn create_categorie(
    paths: State<'_, AppPaths>,
    data: CreateCategorieRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = CategorieRepository::new(&conn);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn create_marque(
    paths: State<'_, AppPaths>,
    data: CreateMarqueRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = MarqueRepository::new(&conn);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn create_depot(
    paths: State<'_, AppPaths>,
    data: CreateDepotRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = DepotRepository::new(&conn);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn create_depot_emplacement(
    paths: State<'_, AppPaths>,
    data: CreateDepotEmplacementRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = EmplacementRepository::new(&conn);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn update_depot_emplacement(
    paths: State<'_, AppPaths>,
    data: UpdateDepotEmplacementRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = EmplacementRepository::new(&conn);
    repository.update(&data)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_depot_emplacement(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = EmplacementRepository::new(&conn);
    repository.delete(id)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
