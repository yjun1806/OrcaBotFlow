<h1 align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/hero-dark.webp">
  <img src="media/hero-light.webp" width="100%" alt="Bot Flow: see what every bot is doing now, and who asked for it. You ask, a bot starts and hands work on to another bot, and both lines run into the panel.">
</picture>
</h1>

<p align="center">
  <img alt="Orca 1.4.316 or later" src="https://img.shields.io/badge/Orca-1.4.316%2B-1da786?style=flat-square">
  <img alt="Tested on macOS" src="https://img.shields.io/badge/tested_on-macOS-55751d?style=flat-square">
  <img alt="In English and Korean" src="https://img.shields.io/badge/languages-English_·_한국어-9b4872?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-6e7781?style=flat-square"></a>
</p>

<p align="center">
  <a href="#install"><b>Install</b></a> ·
  <a href="#use-cases">Use cases</a> ·
  <a href="#features">Features</a> ·
  <a href="#reading-the-timeline">Reading the timeline</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#security-and-privacy">Security</a> ·
  <a href="README.ko.md">한국어</a>
</p>

**Bot Flow is a real-time observability panel for [Orca](https://onorca.dev) bot orchestration.** It traces handoffs between bots and draws a single timeline from your instruction to the jobs it led to. You see what each job is executing, which agent runs it, why a bot has stopped and where it needs your answer, all without opening a chat.

Local bots and bots on remote hosts paired with your Orca appear in the same panel.

## Use cases

| Situation | What Bot Flow shows |
| --- | --- |
| **One bot orchestrates several others** | Which bot each job was delegated to and what it is executing now. Select an instruction to isolate the jobs it led to |
| **You return after time away** | Questions blocked on you, longest wait first, with running jobs right below |
| **A bot has gone quiet** | Whether it is idle, waiting on a dependency, or its session has exited. Stopped bots also show since when |
| **You are focused on other work** | The number of open questions in the status bar, with optional desktop notifications |
| **Your bots are distributed across hosts** | Local and remote bots side by side, each marked with its execution environment |
| **You run several orchestrations in parallel** | An isolated timeline for each group |

Bot Flow observes and never orchestrates: your bots split, delegate and execute the work. It is not an audit log or a cost report either. It covers the current state and the execution path that led to it. If you work with one bot in one chat, Orca's chat view is enough.

## Install

```sh
orca plugin install yjun1806/OrcaBotFlow
```

Orca lists the permissions the plugin requests and prints an approval command. Run it, open **Bot Flow** in the right sidebar and select the bots to observe. No bot is selected by default.

## Features

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/use-dark.webp">
  <img src="media/use-light.webp" align="right" width="400" alt="The panel in use: a click on a black bubble highlights the job it led to, a new job arrives with an N badge, a finished job leaves, and the bot that stopped says what it is waiting for.">
</picture>

**Human-in-the-loop first.** Questions that need your answer stay at the top, sorted by wait time. One click takes you to the question in Orca. With the panel closed, the count stays in the status bar.

**Instruction-to-job tracing.** Every instruction you give a bot is pinned to its lane as a bubble. Hover to expand it, or click to highlight the jobs it led to, across every bot they were handed to.

**Handoff visualization.** An arrow branches from the delegating bot to the bot that took the job. The lane keeps flowing for as long as the job runs.

**Live execution state.** Below the "Now" line, each bot has a card with the agent on the job, its current action and the elapsed time. Jobs started within the last minute carry an **N** badge.

**Stop reasons.** Bot Flow separates bots that are waiting from sessions that have exited, and shows what each one is waiting for and since when.

<sub>All screenshots show the real panel with sample data.</sub>

<br clear="right">
<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Trace an instruction</h3>
      <p>Select a bubble to highlight its execution path, including the jobs handed on to other bots.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/said-dark.webp">
        <img src="media/said-light.webp" width="100%" alt="A bubble is open and two paths are highlighted, from the bubble to River and on to Moss. The rest is faded.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Inspect a job</h3>
      <p>Expand a job for its event log: who requested it, what it received since, and its current action.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/job-dark.webp">
        <img src="media/job-light.webp" width="100%" alt="An open job lists, in order, who asked for it, an answer from River, a problem reported by Moss, and what it is doing now.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Find out why a bot stopped</h3>
      <p>Expand a stopped bot to list everything it is waiting for, with a shortcut to its chat.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/stop-dark.webp">
        <img src="media/stop-light.webp" width="100%" alt="Three stopped bots. Moss is open and lists two things it is waiting for.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Group bots by team</h3>
      <p>Each group renders its own timeline. Names and avatars come straight from Orca.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/pick-dark.webp">
        <img src="media/pick-light.webp" width="100%" alt="The screen for choosing bots: a Shop group with four bots and a Personal group with two.">
      </picture>
    </td>
  </tr>
</table>

## Reading the timeline

Each color has a single meaning: **black** is you (white in the dark theme), **orange** is waiting on you, **a bot's own color** is work in progress, and **gray** is a handoff between bots.

| Element | Meaning |
| --- | --- |
| Black bubble | An instruction you gave the bot on that lane. A number means consecutive instructions grouped into one |
| Ring | The start of a job |
| Gray arrow | A job delegated from one bot to another. A faded arrow is context handed over later |
| Moving dashes | A running job, traced down to its card |
| Orange card | A question that needs your answer |
| **N** | A job started within the last minute |
| Icon before a job | The agent running it, such as Claude or Codex |
| Icon after a job | The current action: running a command, editing, reading, thinking or waiting for a result |

Click an avatar at the top to isolate that bot's jobs and the ones it delegated. To collapse anything, press Esc, click an empty area or choose "Show less".

<details>
<summary>Full reference</summary>

<br>

**Bubbles.** Up to five are shown: instructions that led to running jobs, plus anything you said in the last 30 minutes. A bubble also shows the number of attached images.

**Graph.** Every bot that delegates or receives work has a lane, and time runs from top to bottom. Handoffs sent by one bot within the same minute share a row. Jobs requested from outside the group have a ring but no arrow. Bots that work alone are left out of the graph, and jobs you requested from them are labeled "Asked by you" on the card.

**Stopped and idle.** A bot with no running job is either stopped or idle. It counts as stopped when it has a waiting job, an exited session, or a wait reason recorded in Orca. Idle bots show how many jobs they have delegated or when their next scheduled run starts, if that is within a day. Bots on unreachable hosts are listed as "Not read", never as idle.

**Groups.** Open the settings with the button to the left of Pause. A bot belongs to one group at a time. Click a group title to collapse it.

**Status bar and notifications.** The status bar item appears only while a question is open, and clicking it opens the one that has waited longest. Desktop notifications are off by default and can be enabled at the bottom of the bot selection screen. Items snoozed in Orca are excluded.

**Localization and accessibility.** The panel follows Orca's language: Korean when Orca is in Korean, English otherwise. Animations are disabled when the system is set to reduce motion.

</details>

## How it works

```mermaid
flowchart LR
  panel["Panel<br>renders the timeline"]
  worker["Worker process<br>collects, correlates, redacts"]
  local["Local bots"]
  remote["Bots on paired hosts"]
  panel <-- "3 s or 8 s polling" --> worker
  worker <-- "Orca runtime" --> local
  worker <-- "encrypted WebSocket" --> remote
```

- **Process isolation.** A dedicated Node.js worker on the Orca host collects the data. The panel only renders it.
- **Adaptive polling.** The panel refreshes every 3 seconds while jobs are running and every 8 seconds otherwise, and pauses while hidden. In the background, the worker checks for open questions every minute and for new instructions every 10 minutes.
- **Connection reuse.** Each remote host gets one encrypted WebSocket, closed after 20 seconds without requests.
- **Fault isolation.** One unreachable host does not hold up the others. It is probed in the background and rejoins once it responds.
- **Handoff correlation.** Orca does not record who requested a job. Bot Flow scores the messages a bot received in the 45 minutes before the job started by text similarity, time distance and message type. Below the threshold, it draws no arrow.
- **Incremental rendering.** Only changed DOM nodes are updated, so focus and scroll position survive every refresh.

## Security and privacy

**Bot Flow is read-only.** It never messages your bots or changes their work. There is no telemetry, and no data leaves your own computers. The worker redacts links, email addresses, phone numbers and strings that look like credentials before anything reaches the panel.

| Permission | Purpose |
| --- | --- |
| Trusted worker | Runs the process that reads Orca data, with your user account's access |
| Plugin storage | Groups, collapsed state, lane colors and the notification setting |
| Open workspaces | Navigates to the chat or question you click |
| Notifications | Alerts you to a new question, only if you enable them |

## Limitations

- **Handoff correlation is heuristic.** An arrow is the best match found, not a record kept by Orca.
- **Instructions can be missing or have no timestamp.** Orca returns only the last 100 entries of a chat, without timestamps. Bot Flow shows a time only for instructions that arrived while it was running.
- **It relies on an internal Orca API.** If an update breaks compatibility, Bot Flow falls back to the public `orca` CLI, and avatars become initials.
- **It is verified on macOS only.** Windows and Linux paths are implemented but untested.

<details>
<summary>Technical notes</summary>

<br>

- Instructions are kept in memory only, so restarting Orca clears them.
- Text over 250 characters without an image cannot be told apart from a run the bot scheduled for itself. It counts as your instruction only if it arrived while Bot Flow was watching.
- Jobs are linked to an instruction by time: those that started after it and before the next one.
- The internal API is the connection module behind the `orca` CLI. Calling it in-process avoids spawning a command for every read.
- In Korean, English text a bot mixes in between Korean sentences is filtered out. In English, bot output is shown verbatim, without translation.

</details>

## Development

Bot Flow is written in TypeScript. The panel lives in `panel/`, and the worker that reads Orca lives in `src/`. `worker.mjs` and `index.html` are build artifacts, so do not edit them directly. zod is bundled, so there are no runtime dependencies to install.

```sh
bun install
bun run check   # type check
bun run test
bun run build
orca plugin validate .
bun run bump    # increment the patch version
```

`bun demo/build.ts` builds the panel with sample data into `demo/out/index.html`, which opens in any browser. The hero image at the top is rendered from `demo/hero.html`.

Versions follow `0.0.N`, incremented once for every change merged into `main`.

## License

MIT. Licenses for zod, the Lucide icons and the agent icons taken from Orca are in `licenses/`. Agent logos are trademarks of their respective owners.
