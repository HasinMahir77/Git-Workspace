import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { git } from "../git/client";
import { githubLoginFromEmail } from "../git/commit-author.helpers";
import { AVATAR_SIZE, GITHUB_AVATAR_URL, GRAVATAR_URL } from "./commit-avatar.constants";

const loginLookups = new Map<string, Promise<string | null>>();

function lookUpLogin(repo: string, commit: string, email: string) {
  const key = `${repo}:${email}`;
  const cached = loginLookups.get(key);
  if (cached) return cached;
  const lookup = git.commitAuthorLogin(repo, commit).catch(() => null);
  loginLookups.set(key, lookup);
  return lookup;
}

function githubAvatarUrl(login: string) {
  return `${GITHUB_AVATAR_URL}/${encodeURIComponent(login)}?s=${AVATAR_SIZE}`;
}

async function gravatarUrl(email: string) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${GRAVATAR_URL}/${hash}?s=${AVATAR_SIZE}&d=404`;
}

export function CommitAvatar({ repo, commit, email, name }: { repo: string; commit: string; email: string; name: string }) {
  const login = githubLoginFromEmail(email);
  const [source, setSource] = useState(login ? githubAvatarUrl(login) : "");
  const [isBroken, setIsBroken] = useState(false);

  useEffect(() => {
    setIsBroken(false);
    if (login) { setSource(githubAvatarUrl(login)); return; }
    let isCurrent = true;
    setSource("");
    void lookUpLogin(repo, commit, email).then(async (found) => {
      const url = found ? githubAvatarUrl(found) : email ? await gravatarUrl(email) : "";
      if (isCurrent) setSource(url);
    });
    return () => { isCurrent = false; };
  }, [repo, commit, email, login]);

  return (
    <span className="commit-avatar" title={name}>
      <UserRound size={12} aria-hidden="true" />
      {source && !isBroken && <img alt="" src={source} referrerPolicy="no-referrer" onError={() => setIsBroken(true)} />}
    </span>
  );
}
