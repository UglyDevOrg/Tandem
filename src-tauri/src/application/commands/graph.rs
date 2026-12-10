use crate::application::graph_layout::build_memory_graph;
use crate::domain::graph::{GraphQuery, MemoryGraphDto};
use crate::infrastructure::sqlite;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub fn memory_graph(
    state: State<'_, AppState>,
    query: Option<GraphQuery>,
) -> Result<MemoryGraphDto, String> {
    let query = query.unwrap_or(GraphQuery {
        mode: "overview".into(),
        kinds: None,
        limit: None,
        focus_kind: None,
        focus_id: None,
        depth: None,
        pool: None,
    });
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let items = sqlite::list_items(&conn, None).map_err(|e| e.to_string())?;
    Ok(build_memory_graph(&items, &query))
}
