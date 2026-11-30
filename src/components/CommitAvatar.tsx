import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { githubLoginFromEmail } from "../git/commit-author.helpers";
import { AVATAR_SIZE, GITHUB_AVATAR_URL, GRAVATAR_URL } from "./commit-avatar.constants";

async function gravatarUrl(email: string) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${GRAVATAR_URL}/${hash}?s=${AVATAR_SIZE}&d=404`;
}

export function CommitAvatar({ email, name }: { email: string; name: string }) {
  const login = githubLoginFromEmail(email);
  const [source, setSource] = useState(login ? `${GITHUB_AVATAR_URL}/${encodeURIComponent(login)}?s=${AVATAR_SIZE}` : "");
  const [isBroken, setIsBroken] = useState(false);

  useEffect(() => {
    setIsBroken(false);
    if (login) { setSource(`${GITHUB_AVATAR_URL}/${encodeURIComponent(login)}?s=${AVATAR_SIZE}`); return; }
    let isCurrent = true;
    setSource("");
    if (email) void gravatarUrl(email).then((url) => { if (isCurrent) setSource(url); });
    return () => { isCurrent = false; };
  }, [email, login]);

  return (
    <span className="commit-avatar" title={name}>
      <UserRound size={12} aria-hidden="true" />
      {source && !isBroken && <img alt="" src={source} referrerPolicy="no-referrer" onError={() => setIsBroken(true)} />}
    </span>
  );
}
