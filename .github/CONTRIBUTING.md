# Contributing to Bot Flow

Thanks for helping. Issues and pull requests are welcome in English or Korean. 한국어로 써도 됩니다.

Found a security problem? Do not open a public issue. Report it privately as described in [SECURITY.md](SECURITY.md).

## Before you start

- **Bug fixes** can go straight to a pull request.
- **New features** need an issue first, so that we can agree on the idea before you build it.

## Setup

You need [Bun](https://bun.sh) 1.4.5, Node.js 26 or later, and Orca 1.4.318 or later.

```sh
bun install
bun run check          # type check
bun run test
bun run build          # writes worker.mjs and index.html
bun demo/build.ts      # the panel with a made-up team, in demo/out/index.html
```

To try your build with real bots, load the folder into Orca. The first command stops and prints an approval command, so run that too. Your copy loads as `local.bot-flow` next to an installed Bot Flow, so disable the installed one first.

```sh
orca plugin dev load .
orca plugin dev unload .
```

`src/` is the worker that reads Orca. `panel/` is the screen. Orca installs the repository as it is and builds nothing, so the generated `worker.mjs` and `index.html` are committed. Never edit them by hand. The pictures come from `demo/`, which uses the same made-up team. The ones for the plugin directory are in `assets/listing/`. The ones for the README are on the [`media` branch](https://github.com/yjun1806/OrcaBotFlow/tree/media), because everything on `main` is downloaded with each install. Rendering them needs the font file `demo/Geist.woff2`, which is not in the repository.

## Principles

A change that breaks one of these needs a very good reason:

- **Read-only.** Bot Flow never messages a bot or changes its work.
- **Private.** No telemetry. Data moves only between the user's own hosts, and job, item and message text is redacted before it reaches the panel.
- **Consistent with Orca.** Names and avatars come from Orca, and host icons match the ones Orca uses. Nothing is tailored to one person's setup.
- **The present first.** The panel shows what is happening now and what led to it. It is not a history.
- **Calm.** Few lines, few colors, little motion, and no motion when the system asks for less.
- **Light.** No runtime dependencies to install, and as little background work as possible while the panel is closed.

## Pull requests

1. Branch from `main`, with a name that says what changes, such as `fix/stray-start-dot`.
2. Keep it to one topic.
3. Run `bun run bump` once. Every merge adds one to the last number. A big new feature raises the middle one instead (`bun run bump minor`). If `main` moves first, merge it and bump again.
4. Fill in every section of the [template](pull_request_template.md). A check fails while a required section is empty. Editing the description runs it again.
5. Commit messages and the PR title follow `<type>: <description>`, with `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf` or `ci`.

CI runs the tests on Linux, macOS and Windows, checks that the committed build matches the source, and validates the plugin with the oldest Orca it supports. Once the checks pass and the review is done, the PR is squash-merged into `main`.

## Releases

Merging does not release anything. The maintainer runs the **release** workflow on `main`. It repeats the build, test and validation checks, then tags the commit with the version, such as `v0.1.0`, and publishes the release notes. The Orca plugin directory picks up the new tag by itself, and a listed version can never be replaced.

---

The pull request template is adapted from [Orca's](https://github.com/stablyai/orca/blob/main/.github/pull_request_template.md), which is under the [MIT license](../licenses/orca.txt).
