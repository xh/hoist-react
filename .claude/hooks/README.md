# Claude Code on the Web - Session Hooks

Scripts supporting [Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web)
sessions on this repo. They no-op in local sessions.

* **`session-start.sh`** - registered as a `SessionStart` hook in `.claude/settings.json`. Writes
  FontAwesome Pro registry auth to `~/.npmrc` and runs `pnpm install`, so `pnpm lint` and
  `pnpm typecheck` work out of the box. Degrades gracefully (with a warning) if the environment
  is missing the configuration below.
* **`setup-toolbox.sh`** - on-demand (not run at session start). Clones `xh/toolbox` as a sibling
  of this checkout, installs its client dependencies, and lists this checkout in
  `toolbox/xh-checkouts.local.json`, so Toolbox builds hoist-react from this source. Enables live
  verification of hoist-react changes with `xh-server start --agent-login`, a fully
  self-contained run - transient H2 in-memory database and form-based login, no MySQL or OAuth
  required.

## Required environment configuration (claude.ai/code)

Configure the web environment used for hoist-react sessions as follows. On Team/Enterprise plans,
an org Owner should create this once as a **shared environment** (claude.ai/admin-settings →
Cloud environments) so every developer gets the same variables, network policy, and setup script
without configuring anything themselves. Environment variables, network policy, and setup scripts
cannot be checked into the repo - only the hooks and settings in `.claude/` are.

### Setup script

Setup scripts run as root in `/workspace`, *above* the cloned repo, once per environment cache
build (the filesystem is then snapshotted and reused by later sessions). Do **not** run
`pnpm install` here - there is no `package.json` in `/workspace`, so it fails with
`ERR_PNPM_NO_PKG_MANIFEST` and blocks every session from starting. hoist-react's dependency
install belongs in `session-start.sh`.

The setup script does these steps:

1. **Maven Central mirror.** The sandbox's shared egress IPs get rate-limited by Maven Central
   (Cloudflare `HTTP 429`) on cold dependency bursts, and a single 429 makes Gradle disable the
   repository for the rest of the build. `repo.grails.org/grails/core` is an Artifactory virtual
   repo that proxies Central and is already on the allowlist below; a Gradle init script puts it
   first. This is sandbox-only and does not touch either repo's `build.gradle`.
2. **JDK 25.** The Gradle toolchain in Toolbox requires JDK 25, and the base image has only JDK 21.
   Keep JDK 21 installed, because `JAVA_HOME` in the base image points to it.
3. **Pre-clone Toolbox and warm the Gradle cache** so per-session `bootRun` skips the downloads
   entirely. `setup-toolbox.sh` reuses a checkout it finds at `/workspace/toolbox`.
4. **Claude Code plugin.** `.claude/settings.json` enables `xh@hoist-ai`, but enabling a plugin
   does not install it.
5. **Support for sessions with several repositories.** These sessions
   [ignore each repo's hooks](https://code.claude.com/docs/en/settings#settings-in-cloud-sessions),
   its `.mcp.json`, and most of its `.claude/settings.json`. The script provides the shared parts at
   user level:
    * `hoist-session-start` runs `pnpm install` in each Hoist repo that is present. If the session
      has one repo with its own `session-start.sh`, it leaves the install to that script.
    * The same hook creates the `.env` that `bootRun` in Toolbox needs, from `.env.template`. It keeps
      an existing `.env`.
    * The hook also prints the Hoist versions that Toolbox uses, for the Hoist Docs connector.
    * User settings allow the connector's tools and turn off AI attribution in commits and PRs.
6. **Branch names.** Cloud sessions start on a branch with a random name. The script writes a
   `~/.claude/CLAUDE.md` that tells Claude to create and push to a branch named for the feature.

Sessions with several repositories cannot start the `hoist-docs` server from `.mcp.json`. Connect
the **Hoist Docs** connector in your
[claude.ai connector settings](https://claude.ai/customize/connectors) instead. Its default version
can differ from the version that Toolbox uses, so pass `library` and `version` to its tools.

The script does not install the `typescript-lsp` plugin, because cloud sessions do not start the
language servers that plugins provide.

The only copy of the script is in the settings of the shared `hoist-dev` environment (claude.ai/code →
cloud environment menu → Edit → Setup script). Do not copy it here. It must exit 0 and finish in under
~5 minutes, so keep every step non-fatal.

The cache is rebuilt whenever the setup script or the allowlist changes, and roughly weekly, so
the pre-cloned Toolbox can be up to a week stale; `setup-toolbox.sh` fast-forwards an existing
checkout before using it.

### Environment variables

| Variable | Purpose |
|----------|---------|
| `FONTAWESOME_NPM_AUTH_TOKEN` | Auth token for the FontAwesome Pro npm registry. Required for `pnpm install`. |
| `APP_TOOLBOX_JS_LICENSES` | Optional. Hoist instance-config override for Toolbox's `jsLicenses` app config, e.g. `{"agGrid":"<key>"}`. Without it the fresh H2 database starts unlicensed and ag-Grid shows its watermark. Only needed if sessions run Toolbox. |

### Network policy domain allowlist

The environment's default `Trusted` network policy allows common package registries but not
everything these scripts need. In the environment dialog, set **Network access** to `Custom`,
check **Also include default list of common package managers**, and list the missing domains one
per line in **Allowed domains** (see
[Cloud environments - Allow specific domains](https://code.claude.com/docs/en/cloud-environments#allow-specific-domains)):

```
npm.fontawesome.com
dl.fontawesome.com
central.sonatype.com
repo.grails.org
xh.io
toolbox.xh.io
```

| Domain | Needed for | In default `Trusted` list? |
|--------|-----------|----------------------------|
| `npm.fontawesome.com` | FontAwesome Pro registry metadata (`pnpm install` - both repos) | **No - must add** |
| `dl.fontawesome.com` | FontAwesome Pro tarballs - the registry 307-redirects downloads here | **No - must add** |
| `central.sonatype.com` | Maven snapshots, e.g. `hoist-core` SNAPSHOT builds (Toolbox server) and their docs index (Toolbox client) | **No - must add** |
| `repo.grails.org` | Grails framework artifacts (Toolbox server) | **No - must add** |
| `xh.io`, `toolbox.xh.io` | Optional. The XH site and the deployed Toolbox app | **No - must add** |
| `registry.npmjs.org` | npm packages (`pnpm install` - both repos) | Yes |
| `github.com` | `git clone` of `xh/toolbox` (`setup-toolbox.sh`) | Yes |
| `services.gradle.org` | Gradle wrapper distribution (Toolbox server) | Yes |
| `plugins.gradle.org` | Gradle plugin portal, e.g. the dotenv plugin (Toolbox server) | Yes |
| `repo1.maven.org` | Maven Central artifacts (Toolbox server) | Yes |

The Toolbox server rows are only needed if sessions will run the full Toolbox app;
`npm.fontawesome.com` alone is enough for lint/typecheck of hoist-react itself.

Note that a blocked domain may surface as an HTTP error from the sandbox proxy rather than a
connection failure, in which case `session-start.sh`'s reachability probe passes and the
subsequent `pnpm install` fails instead - the hook still exits cleanly with a warning.

## Known sandbox limitations

Verified against a live web session. These are properties of the sandbox, not of the hooks or of
Toolbox itself - allowlisting more domains will not resolve them.

### Maven Central rate-limits Gradle hard enough to block `bootRun`

Dependency resolution routinely fails with a Cloudflare rate limit:

```
> Could not GET 'https://repo.maven.apache.org/maven2/.../grails-data-hibernate5-7.2.2.jar'.
  Received status code 429 from server: Too Many Requests
```

A single 429 poisons the whole build - Gradle reports `Repository MavenRepo is disabled due to
earlier error below` and cascades into dozens of unrelated resolution failures. Both
`repo.maven.apache.org` and `repo1.maven.org` are affected (same Cloudflare edge). This is rate
limiting, not a blocked domain: a manual `curl` of the identical URL returns the artifact.

Retrying converges only slowly, since each attempt caches whatever it managed to fetch. The
reliable fix is to prefer a mirror, and `setup-toolbox.sh` installs one for you:
`repo.grails.org/grails/core` is an Artifactory virtual repo that proxies Maven Central and is
already on the allowlist above, serving the full dependency set including the Gradle plugin portal
artifacts. With the mirror in place a cold `bootRun` completes with zero 429s.

The mirror is written to `~/.gradle/init.d/central-mirror.gradle` - global Gradle config, so it
applies to any build in the session without touching project files. The hook only writes it when
`CLAUDE_CODE_REMOTE=true`, and never overwrites an existing file, so a local developer's Gradle
setup is left alone. Delete the file to opt back out.

### The GitHub API is restricted, so the home page GitHub panels stay empty

The sandbox proxy intercepts all `api.github.com` traffic and applies two independent
restrictions:

| Restriction | Effect |
|-------------|--------|
| **GraphQL blocked outright** | `POST /graphql` returns 403 - only pinned PR-review ops are served |
| **REST gated by repo scope** | Repos not attached to the session return 403, *even when public* |

The proxy also strips the caller's `Authorization` header and injects its own credential, so the
token supplied by the app is never consulted - a deliberately bogus token still succeeds against
an in-scope repo.

`GitHubService` uses GraphQL exclusively, so the Hoist Commits and Hoist Releases panels cannot
populate under any configuration, including for repos that *are* in scope:

```
GitHubService [ERROR] | Failure fetching commits for hoist-react | api.github.com/graphql : null
```

**Recommendation: leave `APP_TOOLBOX_GIT_HUB_ACCESS_TOKEN` unset.** The `gitHubAccessToken`
config defaults to `none` on the fresh H2 database. `GitHubService` then makes no calls and logs
one line:

```
GitHubService [INFO] | GitHub integration disabled - no "gitHubAccessToken" config set. Expected for local and throwaway databases.
```

Do not set a real PAT. With one, the service makes 8 GraphQL calls that hang for about 182s
before a `CancellationException`. The proxy's credential injection also means the token would go
unused.

The Docs tab does not use the GitHub API. Toolbox's `pnpm start` exports the docs to static files
before the dev server starts:

- hoist-react's docs come from the checkout in `xh-checkouts.local.json`, which
  `setup-toolbox.sh` sets to this repo.
- hoist-core's docs index comes from Maven: Sonatype's snapshot repository at
  `central.sonatype.com` for a snapshot build, Maven Central for a release. Both are in the
  allowlist table above.

If the export fails, `pnpm start` logs a warning and still starts, and the docs viewers show the
docs as unavailable. Node ignores `HTTPS_PROXY` unless `NODE_USE_ENV_PROXY=1` is set, so set it if
the Maven fetch fails behind the sandbox proxy.

### The running app is not reachable from a browser

`localhost:3000` and `localhost:8080` live inside the session container with no port forwarding
out. Verifying UI changes means driving a headless browser from inside the session and capturing
screenshots. Chromium is pre-installed at `/opt/pw-browsers` with `PLAYWRIGHT_BROWSERS_PATH`
already pointing at it - do not run `playwright install`. The `playwright` npm package is also
pre-installed, so `require('playwright')` works from any directory.

Wait for both servers with `xh-server wait` rather than polling or watching a log. It returns when
they are up, and fails fast with a log tail if one exits:

```bash
pnpm exec xh-server wait
```

Expect a first-compile time of roughly 60-90s.
