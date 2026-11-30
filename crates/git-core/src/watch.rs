use std::time::Duration;

use notify_debouncer_mini::{
    DebounceEventResult, Debouncer, new_debouncer,
    notify::{RecommendedWatcher, RecursiveMode},
};

use crate::Repository;

const DEBOUNCE: Duration = Duration::from_millis(300);

pub struct RepositoryWatcher {
    _debouncer: Debouncer<RecommendedWatcher>,
}

impl Repository {
    pub fn watch(
        &self,
        on_change: impl Fn() + Send + 'static,
    ) -> Result<RepositoryWatcher, String> {
        let mut debouncer = new_debouncer(DEBOUNCE, move |result: DebounceEventResult| {
            if result.is_ok() {
                on_change();
            }
        })
        .map_err(|error| error.to_string())?;
        let watcher = debouncer.watcher();
        let refs = self.common_directory().join("refs");
        let mut targets = vec![(self.git_directory(), RecursiveMode::NonRecursive)];
        if self.common_directory() != self.git_directory() {
            targets.push((self.common_directory(), RecursiveMode::NonRecursive));
        }
        targets.push((refs.as_path(), RecursiveMode::Recursive));
        for (path, mode) in targets {
            watcher
                .watch(path, mode)
                .map_err(|error| error.to_string())?;
        }
        Ok(RepositoryWatcher {
            _debouncer: debouncer,
        })
    }
}
