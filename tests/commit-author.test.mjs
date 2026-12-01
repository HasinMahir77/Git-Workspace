import assert from "node:assert/strict";
import { test } from "node:test";
import { githubLoginFromEmail, knownAuthorLogin, rememberAuthorLogin, subscribeAuthorLogins } from "../src/git/commit-author.helpers.ts";

function createAuthor() {
  return { repo: crypto.randomUUID(), email: `${crypto.randomUUID()}@example.test`, login: crypto.randomUUID() };
}

test("reads the login from GitHub noreply emails", () => {
  assert.equal(githubLoginFromEmail("12345+octocat@users.noreply.github.com"), "octocat");
  assert.equal(githubLoginFromEmail("octocat@users.noreply.github.com"), "octocat");
});

test("returns null for any other email", () => {
  assert.equal(githubLoginFromEmail("octocat@example.com"), null);
});

test("shares a resolved author with matching emails in the same repository", () => {
  const author = createAuthor();
  let notifications = 0;
  const unsubscribe = subscribeAuthorLogins(() => { notifications += 1; });

  rememberAuthorLogin(author.repo, author.email, author.login);

  assert.equal(knownAuthorLogin(author.repo, ` ${author.email.toUpperCase()} `), author.login);
  assert.equal(knownAuthorLogin(crypto.randomUUID(), author.email), null);
  assert.equal(notifications, 1);
  unsubscribe();
});
