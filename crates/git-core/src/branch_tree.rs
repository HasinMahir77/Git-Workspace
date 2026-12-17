use crate::{
    BranchNode, BranchTree, Repository,
    git::{git, text},
};
use std::collections::{HashMap, HashSet};

const CHAIN_LIMIT: &str = "--max-count=5000";

const BRANCH_FORMAT: &str = "--format=%(refname:short)%00%(objectname)%00%(committerdate:iso-strict)%00%(authorname)%00%(contents:subject)%00%(upstream:short)%00%(HEAD)";

struct BranchRef {
    name: String,
    tip: String,
    date: String,
    author: String,
    summary: String,
    upstream: Option<String>,
    is_current: bool,
}

impl Repository {
    /// Arranges the local branches as a tree under the default branch, by where each one forked.
    pub fn branch_tree(&self) -> Result<BranchTree, String> {
        let refs = self.branch_refs()?;
        let Some(root) = default_branch(&refs, self.default_branch_hint()?) else {
            return Ok(BranchTree {
                root: None,
                branches: Vec::new(),
            });
        };
        let parents = self.branch_parents(&refs, &root)?;
        let mut branches = Vec::new();
        for branch in &refs {
            let parent = parents.get(&branch.name).cloned();
            let parent_tip = parent
                .as_ref()
                .and_then(|name| refs.iter().find(|entry| &entry.name == name))
                .map(|entry| entry.tip.as_str());
            let (behind, ahead) = match &parent {
                Some(parent) => self.behind_ahead(parent, &branch.name)?,
                None => (0, 0),
            };
            branches.push(BranchNode {
                name: branch.name.clone(),
                parent,
                tip: branch.tip.clone(),
                summary: branch.summary.clone(),
                author: branch.author.clone(),
                date: branch.date.clone(),
                upstream: branch.upstream.clone(),
                is_current: branch.is_current,
                is_merged: ahead == 0 && parent_tip.is_some_and(|tip| tip != branch.tip),
                ahead,
                behind,
            });
        }
        Ok(BranchTree {
            root: Some(root),
            branches,
        })
    }

    /// Maps each branch except the root to the branch it most likely forked from.
    ///
    /// A branch's own commits are the ones on its first-parent line since it left the root's.
    /// Branches that share own commits are related, and the larger one is taken as the parent
    /// unless one is already merged into the other.
    fn branch_parents(
        &self,
        refs: &[BranchRef],
        root: &str,
    ) -> Result<HashMap<String, String>, String> {
        let root_line: HashSet<String> = self.first_parent_line(root)?.into_iter().collect();
        let mut own: HashMap<&str, HashSet<String>> = HashMap::new();
        for branch in refs.iter().filter(|branch| branch.name != root) {
            let line = self.first_parent_line(&branch.name)?;
            let commits = line.into_iter().take_while(|id| !root_line.contains(id)).collect();
            own.insert(branch.name.as_str(), commits);
        }
        let mut order: Vec<&str> = own.keys().copied().collect();
        order.sort_by_key(|name| (own[name].len(), *name));

        let mut parents: HashMap<String, String> = HashMap::new();
        for child in order {
            let mut best: Option<(usize, usize, &str)> = None;
            for candidate in own.keys().copied().filter(|name| *name != child) {
                let shared = own[child].intersection(&own[candidate]).count();
                let is_cycle = leads_to(&parents, candidate, child);
                if shared == 0 || is_cycle || !self.is_above(candidate, child, &own)? {
                    continue;
                }
                let score = (shared, own[candidate].len(), candidate);
                if best.is_none_or(|current| (score.0, score.1) > (current.0, current.1)) {
                    best = Some(score);
                }
            }
            let parent = best.map_or(root, |(_, _, name)| name);
            parents.insert(child.to_string(), parent.to_string());
        }
        Ok(parents)
    }

    fn is_above(
        &self,
        candidate: &str,
        child: &str,
        own: &HashMap<&str, HashSet<String>>,
    ) -> Result<bool, String> {
        let child_is_inside = self.is_contained(child, candidate)?;
        let candidate_is_inside = self.is_contained(candidate, child)?;
        Ok(match (child_is_inside, candidate_is_inside) {
            (true, false) => true,
            (false, true) => false,
            _ => (own[candidate].len(), child) > (own[child].len(), candidate),
        })
    }

    fn is_contained(&self, branch: &str, container: &str) -> Result<bool, String> {
        let range = format!("{container}..{branch}");
        let output = git(self.root(), ["rev-list", "--count", range.as_str(), "--"])?;
        Ok(text(&output).trim() == "0")
    }

    fn first_parent_line(&self, branch: &str) -> Result<Vec<String>, String> {
        self.lines(&["rev-list", "--first-parent", CHAIN_LIMIT, branch, "--"])
    }

    fn branch_refs(&self) -> Result<Vec<BranchRef>, String> {
        let output = self.lines(&["for-each-ref", BRANCH_FORMAT, "refs/heads/"])?;
        Ok(output
            .iter()
            .filter_map(|line| {
                let fields: Vec<&str> = line.split('\0').collect();
                let [name, tip, date, author, summary, upstream, head] = fields.as_slice() else {
                    return None;
                };
                Some(BranchRef {
                    name: (*name).to_string(),
                    tip: (*tip).to_string(),
                    date: (*date).to_string(),
                    author: (*author).to_string(),
                    summary: (*summary).to_string(),
                    upstream: (!upstream.is_empty()).then(|| (*upstream).to_string()),
                    is_current: *head == "*",
                })
            })
            .collect())
    }

    fn default_branch_hint(&self) -> Result<Option<String>, String> {
        let output = git(
            self.root(),
            ["for-each-ref", "--format=%(symref:short)", "refs/remotes/origin/HEAD"],
        )?;
        Ok(text(&output)
            .trim()
            .strip_prefix("origin/")
            .map(str::to_string))
    }

    fn behind_ahead(&self, base: &str, branch: &str) -> Result<(u32, u32), String> {
        let range = format!("{base}...{branch}");
        let output = git(
            self.root(),
            ["rev-list", "--left-right", "--count", range.as_str(), "--"],
        )?;
        let output = text(&output);
        let mut counts = output.split_whitespace().map(|count| count.parse().unwrap_or(0));
        Ok((counts.next().unwrap_or(0), counts.next().unwrap_or(0)))
    }
}

fn default_branch(refs: &[BranchRef], remote_default: Option<String>) -> Option<String> {
    let has = |name: &str| refs.iter().any(|branch| branch.name == name);
    remote_default
        .filter(|name| has(name))
        .or_else(|| ["main", "master"].iter().find(|name| has(name)).map(|name| (*name).to_string()))
        .or_else(|| refs.iter().find(|branch| branch.is_current).map(|branch| branch.name.clone()))
        .or_else(|| refs.first().map(|branch| branch.name.clone()))
}

fn leads_to(parents: &HashMap<String, String>, from: &str, target: &str) -> bool {
    let mut current = from;
    while let Some(parent) = parents.get(current) {
        if parent == target {
            return true;
        }
        current = parent;
    }
    false
}
