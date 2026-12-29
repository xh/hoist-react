# Build and Publish

Hoist-React uses [GitHub Actions](https://docs.github.com/en/actions) for continuous integration
and npm publishing. All workflow definitions live in `.github/workflows/`.

## CI (`ci.yml`)

Runs automatically on pushes and pull requests to `develop`. Includes two independent jobs:

- **Lint** — installs dependencies via `pnpm install --frozen-lockfile`, then runs `pnpm lint` and
  `pnpm typecheck` as distinct steps. Also runs `pnpm check:vendored`, which fails if files copied
  from dependencies drift from their source. Also gates on a clean production-dependency audit
  (`pnpm audit --prod --audit-level high`). Skipped on scheduled runs.
- **CodeQL** — runs GitHub's CodeQL security analysis for JavaScript/TypeScript. Runs on push, PR,
  and on a weekly schedule.

## Unit Tests (`unit-tests.yml`)

Runs the library's unit tests on pushes and pull requests to `develop`, and on demand for any
branch via `workflow_dispatch`. It reports as a "Vitest" check, the job in the Unit Tests
workflow, on each PR, separate from lint.

- The run page shows a summary of every test, grouped by package, with any failures and their
  diffs first. Failing assertions are also annotated inline on the PR diff.
- A comment on the PR shows the current result, updated in place on each push.
- An HTML report of the run is attached as the `unit-test-report` artifact.
- From `develop`, the report can also be published to GitHub Pages. This is opt-in: enable Pages
  with "GitHub Actions" as its source, and set the repo variable `PUBLISH_TEST_REPORT` to `true`.

See [Unit Testing](./unit-testing.md) for how the tests and the report work.

## Deploy Snapshot (`deploySnapshot.yml`)

Publishes a SNAPSHOT build to npm on every push to `develop`. Can also be triggered manually via
`workflow_dispatch` for any branch, with two optional inputs:

- **Version** - overrides the version from `package.json`. `-SNAPSHOT` is appended if missing.
- **Experimental** - publishes with the `experimental` dist-tag instead of `next`, and skips the
  Toolbox dispatch. Tick it when building a branch with breaking or unfinished changes that
  should not reach Toolbox or other apps tracking `next`. Pushes to `develop` never set it.

How it works:

- The version is sourced from `package.json` (e.g. `82.0.0-SNAPSHOT`). A timestamp is appended
  automatically to ensure each snapshot is unique.
- Snapshots are published with the `next` dist-tag so they don't affect `latest`. Experimental
  runs use the `experimental` dist-tag and leave `next` alone. To try an experimental build in an
  app, install the exact version shown in the run's job summary.
- Lint and unit tests run as part of this workflow. A failure in either blocks the publish.
- Publishing authenticates with npm via OIDC trusted publishing, with no stored npm token.
- Uses `concurrency` with `cancel-in-progress: true` to avoid redundant builds when multiple pushes
  land in quick succession.
- After publishing, polls `npm view` until the registry resolves the dist-tag (`next` or
  `experimental`) to the version just published and its tarball downloads (30 minute limit).
  Publishing returns once npm accepts the tarball, but the new version is not guaranteed to be
  resolvable at that moment.
- Finally, for `next` builds only, fires a `repository_dispatch` (`hoist-react-snapshot`) to
  `xh/toolbox`, which rebuilds and redeploys Toolbox against the new snapshot. The dispatch
  authenticates as the org-owned **XH Build Bot** GitHub App via a short-lived installation token
  minted by `actions/create-github-app-token`, scoped to the toolbox repo with Contents: write.
  Toolbox runs triggered this way show `xh-build-bot[bot]` as the actor. If the poll times out, the
  run warns and skips the Toolbox dispatch.

## Versioning

`develop` always holds the next major version as a snapshot, in the Maven style. For example,
`develop` stays on `90.0.0-SNAPSHOT` while 89.x releases ship. All XH libraries follow this policy.

- For any release, run `pnpm changelog release <version>`. It assembles the fragments in
  `changelog.d/` into a new `## <version> - <date>` block in `CHANGELOG.md` and deletes them.
- Then run the `/xh:curate-changelog` skill in Claude Code. It edits the new block into a short,
  ordered entry. Add the release-level content, such as the upgrade difficulty and the
  upgrade-notes sentence. Review the block, then commit it. See
  [Curating a Release](./changelog-format.md#curating-a-release). Deploy Release fails if
  `CHANGELOG.md` lacks the version or fragments are left over.
- To start curation early, you can use the same skill to merge the fragments into
  `changelog.d/00-curated.md` ahead of the release. This is optional.
- A release without breaking changes goes out as the next minor or patch from the latest tag. Keep
  `package.json` on the snapshot, because Deploy Release sets the published version.
- Before a major release, change any `next`-tagged devDependency in `package.json` to a caret
  range on its release.
- After a major release, bump `package.json` on `develop` to the next major snapshot.
- A hotfix branch cut from v91.0.0 or an earlier tag has no `changelog.d/`. Edit `CHANGELOG.md`
  there directly, as before.

The hoist-dev-utils README section
[Release](https://github.com/xh/hoist-dev-utils/blob/master/README.md#release) describes how
`release` orders entries, rolls the snapshot heading forward, blocks breaking changes in a minor,
and handles hotfixes.

## Deploy Release (`deployRelease.yml`)

Publishes a numbered release to npm. **Manually triggered** from the `master` branch via
`workflow_dispatch`. Requires two inputs:

- **Release Version** — a semver string (e.g. `82.0.0`). Must be exactly one increment (major,
  minor, or patch) from the latest existing release tag.
- **Is Hotfix** — check when releasing a hotfix to a version other than the latest. Requires the
  workflow to be run from a branch other than `master` or `develop`.

The workflow validates the version strictly (semver format, no duplicate tags, correct increment
relative to existing tags), runs lint and unit tests, then:

1. Sets the version in `package.json`.
2. Publishes to npm. A standard release takes the default `latest` dist-tag. A hotfix publishes
   with the `hotfix` dist-tag, so it does not move `latest`.
3. Creates and pushes a `vX.Y.Z` git tag.
4. Creates a GitHub Release. When `CHANGELOG.md` has an entry for the version, the notes start with
   it, followed by GitHub's generated notes. Hotfixes are marked as not-latest so they don't
   supplant the most recent mainline release.
5. Polls npm until the release resolves and its tarball downloads (30 minute limit). A release is
   not done until an app can install it. On timeout the run warns rather than fails.

## Unpublish Snapshots (`unpublishSnapshots.yml`)

Removes old SNAPSHOT pre-release versions from npm. Triggered manually via `workflow_dispatch`.

**This workflow is disabled.** Its first step fails the run before anything is unpublished. npm
blocks unpublish from the token type that `NPM_TOKEN` is. See
[issue #4646](https://github.com/xh/hoist-react/issues/4646).

Inputs:

- **Mode** — `dry-run` (default) previews what would be removed; `execute` actually unpublishes.
- **Max Version** — unpublish SNAPSHOTs with a major version at or below this value (required).
- **Delay** — seconds between unpublish calls for rate limiting (default: 1).
- **Package** — package name (default: `@xh/hoist`).

## Dependabot (`dependabot.yml`)

Automated dependency update PRs are configured for both GitHub Actions and npm dependencies, each
checking weekly.

## Required Secrets and Variables

| Name | Type | Used By | Purpose |
|------|------|---------|---------|
| `FONTAWESOME_PACKAGE_TOKEN` | Secret | CI, Unit Tests, Snapshot, Release | Auth token for the Font Awesome Pro npm registry (`npm.fontawesome.com`). Dependabot reads a separate copy from the Dependabot secrets |
| `NPM_TOKEN` | Secret | Unpublish (disabled) | Auth token for the npm public registry. Snapshot and Release publish via OIDC trusted publishing instead |
| `XH_BUILD_BOT_PRIVATE_KEY` | Secret | Snapshot, Context7 | Private key for the XH Build Bot GitHub App, used to mint installation tokens |
| `XH_BUILD_BOT_CLIENT_ID` | Variable | Snapshot, Context7 | Client ID of the XH Build Bot GitHub App |
| `CONTEXT7_API_KEY` | Secret | Context7 | API key for the Context7 docs refresh |
| `ANTHROPIC_API_KEY` | Secret | Claude | API key for the Claude workflow |
| `GITHUB_TOKEN` | Secret | Release | Provided automatically by GitHub Actions; used for `gh release create` |

The XH Build Bot app is registered under the xh GitHub org and installed org-wide. Its credentials
(app ID, client ID, and private key) are kept in the team 1Password vault under
"GitHub App: XH Build Bot". To rotate, generate a new private key on the app's settings page, update
the 1Password item and the `XH_BUILD_BOT_PRIVATE_KEY` secret here and in hoist-core, then revoke the
old key.

To rotate the Font Awesome token, also update the copy in the Dependabot secrets.

Font Awesome Pro packages are sourced from the official Font Awesome registry at
`npm.fontawesome.com` (configured in `.npmrc`). The `FONTAWESOME_PACKAGE_TOKEN` secret is appended
to `.npmrc` at build time rather than being checked into source control.
