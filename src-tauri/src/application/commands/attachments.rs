use crate::domain::memory::ChatAttachment;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::fs;
use std::path::{Path, PathBuf};

const MAX_ATTACHMENTS: usize = 40;
const MAX_FILE_BYTES: u64 = 80 * 1024 * 1024;

#[tauri::command]
pub fn prepare_chat_attachments(
    paths: Vec<String>,
    limit: Option<usize>,
) -> Result<Vec<ChatAttachment>, String> {
    if paths.is_empty() {
        return Ok(Vec::new());
    }

    let cap = limit.unwrap_or(MAX_ATTACHMENTS).min(MAX_ATTACHMENTS);
    if cap == 0 {
        return Err("Слишком много вложений.".into());
    }

    let mut out = Vec::new();
    for raw in paths {
        if out.len() >= cap {
            break;
        }
        let path = PathBuf::from(&raw);
        if !path.exists() {
            continue;
        }
        let meta = fs::metadata(&path)
            .map_err(|e| format!("Не удалось прочитать {}: {e}", path.display()))?;
        if meta.is_dir() {
            collect_dir_files(&path, &path, &mut out, cap)?;
        } else if meta.is_file() {
            let name = path
                .file_name()
                .map(|s| s.to_string_lossy().into_owned())
                .unwrap_or_else(|| "file".into());
            out.push(read_file(&path, &name)?);
        }
    }

    if out.is_empty() {
        return Err("Не удалось прочитать файлы из перетащенного пути.".into());
    }
    Ok(out)
}

fn collect_dir_files(
    root: &Path,
    current: &Path,
    out: &mut Vec<ChatAttachment>,
    cap: usize,
) -> Result<(), String> {
    if out.len() >= cap {
        return Ok(());
    }
    let meta = match fs::metadata(current) {
        Ok(meta) => meta,
        Err(_) => return Ok(()),
    };
    if meta.is_file() {
        let name = current
            .strip_prefix(root)
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .unwrap_or_else(|_| {
                current
                    .file_name()
                    .map(|s| s.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "file".into())
            });
        out.push(read_file(current, &name)?);
        return Ok(());
    }
    if !meta.is_dir() {
        return Ok(());
    }
    let mut entries = match fs::read_dir(current) {
        Ok(rd) => rd.collect::<Result<Vec<_>, _>>().unwrap_or_default(),
        Err(_) => return Ok(()),
    };
    entries.sort_by_key(|entry| entry.file_name());
    for entry in entries {
        if out.len() >= cap {
            break;
        }
        collect_dir_files(root, &entry.path(), out, cap)?;
    }
    Ok(())
}

fn read_file(path: &Path, name: &str) -> Result<ChatAttachment, String> {
    let meta = fs::metadata(path).map_err(|e| format!("Не удалось прочитать {name}: {e}"))?;
    if meta.len() > MAX_FILE_BYTES {
        return Err(format!(
            "Файл слишком большой (максимум 80 МБ): {name}"
        ));
    }
    let bytes = fs::read(path).map_err(|e| format!("Не удалось прочитать {name}: {e}"))?;
    let (kind, mime) = classify_path(path, &bytes);
    Ok(ChatAttachment {
        kind: kind.into(),
        name: name.to_string(),
        mime,
        data: STANDARD.encode(bytes),
        encoding: Some("base64".into()),
    })
}

fn classify_path(path: &Path, bytes: &[u8]) -> (&'static str, String) {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase());
    match ext.as_deref() {
        Some("png") => ("image", "image/png".into()),
        Some("jpg") | Some("jpeg") => ("image", "image/jpeg".into()),
        Some("gif") => ("image", "image/gif".into()),
        Some("webp") => ("image", "image/webp".into()),
        Some("bmp") => ("image", "image/bmp".into()),
        Some("svg") => ("image", "image/svg+xml".into()),
        Some("heic") => ("image", "image/heic".into()),
        Some("mp4") => ("video", "video/mp4".into()),
        Some("webm") => ("video", "video/webm".into()),
        Some("mov") => ("video", "video/quicktime".into()),
        Some("avi") => ("video", "video/x-msvideo".into()),
        Some("mkv") => ("video", "video/x-matroska".into()),
        Some("mp3") => ("audio", "audio/mpeg".into()),
        Some("wav") => ("audio", "audio/wav".into()),
        Some("ogg") => ("audio", "audio/ogg".into()),
        Some("flac") => ("audio", "audio/flac".into()),
        Some("m4a") => ("audio", "audio/mp4".into()),
        Some("aac") => ("audio", "audio/aac".into()),
        Some("pdf") => ("file", "application/pdf".into()),
        Some("zip") => ("file", "application/zip".into()),
        Some("json") => ("file", "application/json".into()),
        Some("txt") | Some("md") | Some("csv") | Some("log") => {
            ("file", "text/plain".into())
        }
        _ => {
            if looks_like_image(bytes) {
                ("image", "image/png".into())
            } else {
                ("file", "application/octet-stream".into())
            }
        }
    }
}

fn looks_like_image(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0x89, b'P', b'N', b'G'])
        || bytes.starts_with(&[0xFF, 0xD8, 0xFF])
        || bytes.starts_with(b"GIF8")
        || bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP")
}
