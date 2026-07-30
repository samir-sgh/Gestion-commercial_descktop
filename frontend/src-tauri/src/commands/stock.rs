// use tauri::State;

// use crate::{
//     app::state::AppPaths,
//     db::connection::open_connection,
//     models::{
//         ApiResponse, CreateStockMouvementRequest, StockFilter, StockMouvement,
//         StockMouvementFilter, StockOverviewItem, StockOverviewResponse,
//     },
//     repositories::stock_repository::StockRepository,
// };

use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        dto::stock_dto::{
            AssignStockEmplacementRequest, CreateInventaireSessionRequest, CreateStockLotRequest,
            CreateStockMouvementRequest, CreateStockTransferRequest, StockLotFilter,
            StockMouvementFilter, UpdateInventaireSessionRequest, UpdateStockLotRequest,
            UpsertInventaireLigneRequest,
        },
        entities::stock::{InventaireDetail, InventaireSession, StockLot, StockMouvement},
        stock::{StockFilter, StockOverviewItem, StockOverviewResponse},
        ApiResponse,
    },
    repositories::{stock_lot_repository::StockLotRepository, stock_repository::StockRepository},
};

#[tauri::command]
pub fn get_stock_overview(
    paths: State<'_, AppPaths>,
    params: Option<StockFilter>,
) -> Result<ApiResponse<StockOverviewResponse>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);

    let filter = params.unwrap_or_default();
    let result = repository.overview(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn create_inventaire_session(
    paths: State<'_, AppPaths>,
    session: CreateInventaireSessionRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let id = repository.create_inventaire_session(&session)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn update_inventaire_session(
    paths: State<'_, AppPaths>,
    session: UpdateInventaireSessionRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    repository.update_inventaire_session(&session)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_inventaire_sessions(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<InventaireSession>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let result = repository.inventaire_sessions()?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn get_inventaire_detail(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<InventaireDetail>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let result = repository.inventaire_detail(id)?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn upsert_inventaire_ligne(
    paths: State<'_, AppPaths>,
    ligne: UpsertInventaireLigneRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    repository.upsert_inventaire_ligne(&ligne)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn validate_inventaire_session(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    repository.validate_inventaire_session(id)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_stock_alertes(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<StockOverviewItem>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let result = repository.alertes()?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn create_stock_mouvement(
    paths: State<'_, AppPaths>,
    mouvement: CreateStockMouvementRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let id = repository.create_mouvement(&mouvement)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn create_stock_transfer(
    paths: State<'_, AppPaths>,
    transfer: CreateStockTransferRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    repository.create_transfer(&transfer)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn assign_stock_emplacement(
    paths: State<'_, AppPaths>,
    data: AssignStockEmplacementRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    repository.assign_emplacement(&data)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_stock_lots(
    paths: State<'_, AppPaths>,
    params: Option<StockLotFilter>,
) -> Result<ApiResponse<Vec<StockLot>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockLotRepository::new(&connection);
    let result = repository.list(&params.unwrap_or_default())?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn create_stock_lot(
    paths: State<'_, AppPaths>,
    data: CreateStockLotRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockLotRepository::new(&connection);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: id,
    })
}

#[tauri::command]
pub fn update_stock_lot(
    paths: State<'_, AppPaths>,
    data: UpdateStockLotRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockLotRepository::new(&connection);
    repository.update(&data)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_stock_lot(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockLotRepository::new(&connection);
    repository.delete(id)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_produit_mouvements(
    paths: State<'_, AppPaths>,
    id: i32,
    params: Option<StockMouvementFilter>,
) -> Result<ApiResponse<Vec<StockMouvement>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;

    let repository = StockRepository::new(&connection);
    let filter = params.unwrap_or_default();

    let result = repository.mouvements(id, &filter)?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}

#[tauri::command]
pub fn get_stock_mouvements(
    paths: State<'_, AppPaths>,
    params: Option<StockMouvementFilter>,
) -> Result<ApiResponse<Vec<StockMouvement>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = StockRepository::new(&connection);
    let filter = params.unwrap_or_default();
    let result = repository.all_mouvements(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: result,
    })
}
