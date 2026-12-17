mod commands;
mod repositories;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(repositories::Repositories::default())
        .manage(commands::AccountActions::default())
        .manage(commands::RepositoryWatch::default())
        .invoke_handler(tauri::generate_handler![
            commands::open_repository,
            commands::init_repository,
            commands::clone_repository,
            commands::watch_repository,
            commands::get_status,
            commands::get_sync_state,
            commands::get_branches,
            commands::get_diff,
            commands::get_history,
            commands::get_commit_graph,
            commands::get_branch_tree,
            commands::get_commit_diff,
            commands::get_commit_files,
            commands::compare_branches,
            commands::get_branch_groups,
            commands::get_recovery,
            commands::get_stashes,
            commands::run_operation,
            commands::cancel_operation,
            commands::tool_versions,
            commands::check_for_update,
            commands::install_update,
            commands::restart_after_update,
            commands::open_terminal,
            commands::external_editor,
            commands::reveal_in_file_manager,
            commands::open_in_editor,
            commands::open_with_default_program,
            commands::open_on_github,
            commands::has_github_remote,
            commands::open_pull_request,
            commands::get_head_message,
            commands::get_blame,
            commands::get_conflict_sides,
            commands::get_pull_request,
            commands::get_commit_author_login,
            commands::github_accounts,
            commands::sign_in_to_github,
            commands::cancel_github_sign_in,
            commands::switch_github_account,
            commands::setup_github_https,
            commands::open_github_device_verification,
        ])
        .run(tauri::generate_context!())
        .expect("could not start Git Workspace");
}
