use super::settings_repo::{get_setting, set_setting};
use rusqlite::Connection;

pub fn seed_if_empty(conn: &Connection) -> Result<(), rusqlite::Error> {
    let model = get_setting(conn, "model")?.unwrap_or_else(|| "GPT-4o".into());
    set_setting(conn, "model", &model)?;

    conn.execute_batch(
        "
        DELETE FROM memory_items
        WHERE title IN (
          'Идея: бот для лидов',
          'Переписка о релизе',
          'Голосовая заметка в дороге',
          'Черновик ТЗ Tandem',
          'Заметка: не перегружать UI',
          'Статья про embeddings'
        );
        ",
    )?;

    Ok(())
}
