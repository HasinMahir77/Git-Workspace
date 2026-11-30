import assert from "node:assert/strict";
import { test } from "node:test";
import { githubLoginFromEmail } from "../src/git/commit-author.helpers.ts";

test("reads the login from GitHub noreply emails", () => {
  assert.equal(githubLoginFromEmail("12345+octocat@users.noreply.github.com"), "octocat");
  assert.equal(githubLoginFromEmail("octocat@users.noreply.github.com"), "octocat");
});

test("returns null for any other email", () => {
  assert.equal(githubLoginFromEmail("octocat@example.com"), null);
});
