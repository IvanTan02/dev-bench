//! DevBench native shell. Keep this small: tools live in the web app (see CLAUDE.md).

use tauri_plugin_dialog::DialogExt;

/// Asks where to save (native save dialog) and writes `contents` there.
/// Returns the saved path, or `None` if the user cancelled. Only the chosen path is ever written.
#[tauri::command]
async fn save_text_file(
    app: tauri::AppHandle,
    file_name: String,
    contents: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    let exts: Vec<&str> = extensions.iter().map(String::as_str).collect();
    let Some(path) = app
        .dialog()
        .file()
        .set_file_name(&file_name)
        .add_filter(&filter_name, &exts)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path, contents).map_err(|e| format!("Couldn't save the file: {e}"))?;
    Ok(Some(path.display().to_string()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_text_file])
        .run(tauri::generate_context!())
        .expect("error while running DevBench");
}
