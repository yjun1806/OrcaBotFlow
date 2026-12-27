<h1 align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/hero-dark.webp">
  <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/hero-light.webp" width="100%" alt="Bot Flow: see what every bot is doing now, and who asked for it. You ask, a bot starts and hands work on to another bot, and both lines run into the panel.">
</picture>
</h1>

<p align="center">
  <img alt="Orca 1.4.318 or later" src="https://img.shields.io/badge/Orca-1.4.318%2B-1da786?style=flat-square">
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

**Bot Flow is a real-time observability panel for [Orca](https://onorca.dev) bot orchestration.** It traces handoffs between bots and lays out each instruction, and the jobs it led to, on a timeline. You can see what every job is doing, which agent is running it, why a bot has stopped and which questions need your answer, all without opening a chat.

Local bots and bots on remote hosts paired with your Orca appear in the same panel.

## Use cases

| Situation | What Bot Flow shows |
| --- | --- |
| **One bot orchestrates several others** | Which bot each job was delegated to and what that bot is doing now. Click an instruction to highlight the jobs it led to |
| **Several bots share one piece of work** | In the "By work" view, who asked for it, which bots share it and how many items are done |
| **You want to know how today is going** | In the "By work" view, today's items by hour and by bot: done, in progress, waiting or needing you. Click a bar to list that hour's items |
| **You return after time away** | Questions that need your answer, longest wait first, above the timeline and the running jobs |
| **A bot has gone quiet** | Whether the bot is idle, is waiting on something or has an exited session. Stopped bots also show how long they have been stopped |
| **You are focused on other work** | The number of open questions in the status bar, with optional desktop notifications |
| **Your bots are distributed across hosts** | Local and remote bots side by side, with a host icon on each card |
| **You run several orchestrations in parallel** | A separate timeline for each group of bots |

Bot Flow observes and never orchestrates: your bots split, delegate and execute the work. It is not an audit log or a cost report either. It covers the current state and the execution path that led to it. If you work with one bot in one chat, Orca's chat view is enough.

## Install

Bot Flow requires the Orca desktop app, version 1.4.318 or later. The panel does not open in Orca on the web or on mobile.

On [Bot Flow's page](https://orca.dev/plugins/yjun1806/orcabotflow) in the Orca plugin directory, click **Open in Orca** and approve the installation.

To install from a terminal, run the command below. It lists the permissions the plugin requests and prints an approval command. Run that command too to finish. On Linux, the command may be named `orca-ide` instead of `orca`.

```sh
orca plugin install yjun1806/OrcaBotFlow
```

Once it is installed, open **Bot Flow** in the right sidebar and select the bots to observe. No bot is selected by default.

## Features

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/use-dark.webp">
  <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/use-light.webp" align="right" width="400" alt="The panel in use: a click on a black bubble highlights the job it led to, a new job arrives with an N badge, a finished job leaves, and the bot that stopped says what it is waiting for.">
</picture>

**Two views.** "By bot" shows what each bot is doing now. "By work" shows who asked for each piece of work, which bots share it and how far along it is, below a chart of the items that moved today, stacked by state. Both views show the same running jobs. The timeline and the stopped and idle bots appear only in "By bot".

**Human-in-the-loop queue.** Questions that need your answer stay at the top of each group, longest wait first. One click takes you to the question in Orca. With the panel closed, the count stays in the status bar.

**Instruction-to-job tracing.** Recent instructions, and those behind running jobs, appear as bubbles on the lane of the bot that received them. Hover over a bubble to expand it, or click it to highlight the jobs it led to, including those handed on to other bots.

**Handoff visualization.** An arrow points from the delegating bot to the bot that took the job. Dashes then move along that bot's lane for as long as the job runs.

**Live execution state.** Below the "Now" line, each working bot has a card listing its running jobs. Each job shows the bot that delegated it, the agent running it, its current action and how long that action has taken. Jobs started within the last minute carry an **N** badge.

**Stop reasons.** Bot Flow distinguishes a bot that is waiting from one whose session has exited. It shows what a waiting bot is waiting for and how long each bot has been stopped. For a bot or job stopped by a usage limit, it shows when the limit resets or when Orca will continue the work. If you switch to an account with room, the label changes to "Limit lifted".

<sub>All screenshots show the real panel with sample data.</sub>

<br clear="right">
<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Follow a piece of work</h3>
      <p>When your bots put the parent item's number on the first line of an Orca item's description, items split across bots share one card with a count of the finished ones. Each item shows its state in Orca. The message to send your bots is in the full reference below.</p>
      <p>Jobs with no linked item are grouped by the instruction or the chat they came from.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/work-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/work-light.webp" width="100%" alt="The By work view. A chart stacks the 30 items that moved today by hour and by state: 22 done, 4 in progress, 3 waiting and 1 that needs you. Below it, bots share the cart work you gave Maple, and one of five items is done. The items of River, Wren and Moss are in progress, and Moss is waiting for a result.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Trace an instruction</h3>
      <p>Click a bubble to highlight its execution path, including the jobs handed on to other bots.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/said-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/said-light.webp" width="100%" alt="A bubble is open and two paths are highlighted, from the bubble to River and on to Moss. The rest is faded.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Inspect a job</h3>
      <p>Expand a job to see its recent events: who requested it, the latest messages it received and what it is doing now. "Open this chat" takes you to the chat of the agent running it, including on remote hosts.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/job-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/job-light.webp" width="100%" alt="An open job lists, in order, who asked for it, an answer from River, a problem reported by Moss, and what it is doing now.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Find out why a bot stopped</h3>
      <p>Expand a stopped bot to see what it is waiting for, with a shortcut to its chat.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/stop-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/stop-light.webp" width="100%" alt="Three stopped bots. Moss is open and lists two things it is waiting for.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Group bots by team</h3>
      <p>Each group gets its own timeline. Names and avatars come from Orca.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/pick-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/pick-light.webp" width="100%" alt="The screen for choosing bots: a Shop group with four bots and a Personal group with two.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>See running subagents</h3>
      <p>When a job runs subagents, the bot's card shows how many. Expand the job to see each subagent's task, current action and running time.</p>
      <p>Subagents leave the list when they finish.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crew-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crew-light.webp" width="100%" alt="An open job lists three running subagents, each with its task, what it is doing now and how long it has been running.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Track work delegated outside the group</h3>
      <p>When a bot in the group delegates to a bot that is in no group, the receiving bot gets a card in a separate section below the group's cards.</p>
      <p>The section leaves out that bot's other work and disappears when the delegated work ends.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/outside-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/outside-light.webp" width="100%" alt="Below the group's cards, a section named Delegated outside the group shows Fern, a bot in no group, comparing delivery prices for Maple.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Follow a large group</h3>
      <p>The panel draws as many lanes as fit and gathers the other bots in one lane. With more than eight working bots, each card folds to one line.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crowd-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crowd-light.webp" width="100%" alt="A group with 20 working bots. Ten have their own lane and the other ten share a +10 lane. Each card is a single line.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Keep questions in reach</h3>
      <p>When you scroll past the questions that need your answer, a button stays at the bottom of the panel. Click it to expand the list.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/ask-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/ask-light.webp" width="100%" alt="The panel is scrolled down. An open list at the bottom shows two questions that need your answer.">
      </picture>
    </td>
  </tr>
</table>

## Reading the timeline

**Black** marks your instructions (white in the dark theme), **orange** marks questions that need your answer and work that waits for a person, **a bot's lane color** marks its running jobs, and **gray** marks handoffs between bots. Lane colors are extracted from each bot's avatar. If two bots in a group would get nearly the same color, the second one uses another color from its avatar.

| Element | Meaning |
| --- | --- |
| Black bubble | An instruction you gave the bot on that lane. A number means consecutive instructions grouped into one |
| Ring | The start of a job. A filled dot with a number means that many jobs started in that row |
| Gray arrow | A job delegated from one bot to another. A faded arrow is a message between bots that did not start a job |
| Moving dashes | A running job. Each lane leaves the border of its avatar, merges into one trunk at "Now" and branches off to the bot's card |
| Icon on a lane | The current action, such as running a command, editing, reading or thinking. Its name and elapsed time are on the right. Narrow panels show only the time |
| Pause icon and solid line | A job waiting for a background command, a delegated subtask or an answer from the bot that delegated it. The label on the right, "Awaiting result" or "Asking bot", says which |
| Orange card | A question that needs your answer, or a job that cannot continue until you answer or approve. When you scroll past it, it stays within reach as a button at the bottom |
| **N** | A job started within the last minute |
| Avatar and arrow before a job | The bot that delegated it. A person icon marks a job you requested yourself |
| Icon next to the elapsed time | The agent running the job, such as Claude, Codex or Gemini |
| **+N** | One lane for the N bots that do not fit in the panel. Click it to show their cards below |

Click an avatar at the top to highlight that bot's jobs and the ones it delegated. To collapse an open bubble, job or bot, press Esc or click an empty area. Open jobs and bots also have a "Show less" button.

<details>
<summary>Full reference</summary>

<br>

**By work.** Click "By work" at the top right to group the running jobs by the work they belong to. Orca has no field that links one bot item to another, so Bot Flow reads a `Parent: #number` line at the start of an item's description. Send this to every bot that hands on or receives work:

```text
When you hand work to another bot, include the number of your own Orca item (orca bot item) for that work. When another bot hands you work with an item number, create your own item and put that number on the first line of its description, like this: Parent: #12
```

While at least one of them is running, linked items share one card with their progress, such as "1 of 5 done". Every card and row shows a state with the icon and color Orca uses: the item's own state, or "In progress" or "Needs you" if there is no item. The progress bar and the chart use brighter shades of the same colors, except waiting, which is blue instead of gray. Each host numbers its items separately, so only items on the same host can be linked by number.

A job also joins an item when its title starts with that item's number, such as "Item 12 fix the login page" or "699 fix the login page". The number needs at least two digits after a word like "item" or "task", and three without one. Write a one-digit number as "item #3". A bare "#699" is taken for a GitHub number and is not matched. Neither are finished items.

Jobs that match no item are grouped by the instruction that started them or, if none is found, by the separate chat a bot opened for the work. If all of them came from one such chat, the title is the work that chat was given, or the chat's own title if you instructed it directly. Otherwise the title is your instruction. The jobs stay together even while that chat is idle. If Orca does not record the chat either, the job joins the job of the bot that delegated it, as long as that bot is running only one. A job with nothing to group with, including one that the bot you asked handles alone, appears under "One-bot items" if it has an item and under "Other work" if it does not. "One-bot items" lists items that need you first, then those in progress, then those waiting.

Items not shown above that are waiting, or marked in progress with no activity, are counted at the bottom. Click the count to list them.

**Items moved today.** In "By work", each group opens with a chart of the items that moved today. Each bar is one hour, stacked by state: done, in progress, waiting and needs you. Hover over a bar for that hour's counts by state and by bot. The avatars below the chart show each bot's total; hover over one to see it by state.

Click a bar to list that hour's items by state, newest first. An item that is done or waiting also shows the start of the note its bot left on it. To close the list, click the bar again, press Esc or click an empty area. Click the title above the chart to list the whole day, and again to close the list. A list of 10 or more items opens with the first 8, and "Show N more" shows the rest. Each group lists its latest 200 items; older ones are only counted.

An item is counted once, in the hour it reached its current state: when it was closed (done), last delegated or else created (in progress), put on hold (waiting) or last edited (needs you). Items still running since yesterday are added to the midnight bar and marked "Since yesterday". Items that have been waiting or have needed you since before today, planned and canceled items, and jobs without an item are not counted. If there is nothing to count, the chart is hidden. For each bot, Bot Flow reads up to 500 finished items, 100 waiting items, and 100 items that are in progress or need you.

**Bubbles.** Each group shows up to five instructions: those that led to running jobs, plus any from the last 30 minutes. A bubble also shows the number of attached images.

**Graph.** Every bot that delegates or receives work has a lane, and time runs from top to bottom. Handoffs sent by one bot within the same minute share a row. When more than six rows start jobs, the window widens step by step, up to 12 hours, but a row never spans one of your instructions. Click a row to list its jobs. Jobs requested from outside the group have a ring but no arrow. Bots that work alone are left out of the graph, and jobs you requested from them are labeled "Asked by you" on the card.

**Large groups.** The panel draws as many lanes as fit its width and gathers the other bots in one "+N" lane. Up to three bots with two or more delegations or instructions from you keep their own lanes, along with the most recently active bots. With more than eight working bots, each card folds to one line. A folded card shows the most recently started job, the bot that delegated it and a status icon for each job. Click it to expand.

**Subagents.** When a job or chat runs subagents, the second line of its entry on the card starts with their number. If the card is folded to one line, expand it to see the number. Expand the job or chat to see each subagent's task, current action and running time. The list shows up to eight and gives a count of the rest. Running time is counted from when Orca first detected the subagent. While a job is only waiting for subagents or a background command, its status reads "Awaiting result". What the list shows depends on what each agent reports to Orca.

**Work delegated outside the group.** When a bot in the group delegates to a bot that is in no group, the receiving bot gets a card in a separate section below the group's cards. The section leaves out that bot's other work and disappears when the delegated work ends. A bot that belongs to another group appears only in that group's timeline. Work delegated more than 12 hours ago is not shown.

**Stopped and idle.** A bot with no running job is stopped, idle or waiting for a person. It counts as stopped when it has hit a usage limit, or has a waiting job, an exited session or a wait reason recorded in Orca. A job or chat that cannot continue until a person answers or approves is listed with the open questions at the top, under "waiting for your answer". If the bot has filed a question from the same chat, only the question appears. A bot paused in Orca is labeled "Paused" and shows no next scheduled run. Idle bots show how many jobs they have delegated or when their next scheduled run starts, if that is within a day. Bots on unreachable hosts are listed as "Not read", never as idle.

**Groups.** Open "Choose bots" with the button to the left of Pause. A bot belongs to one group at a time. Click a group title to collapse it.

**Status bar and notifications.** The status bar item appears only while a question is open, and clicking it opens the one that has waited longest. Jobs that wait for an answer or approval without a filed question are not included in its count. Desktop notifications are off by default and can be enabled at the bottom of the "Choose bots" screen. Questions snoozed in Orca appear in neither the panel, the status bar nor the notifications.

**When a read fails.** If the panel cannot read your bots or your saved groups, it shows a notice that fits the cause and retries automatically. Click **Try again** to retry at once. If a change to your groups or the notification setting cannot be saved, a **Save again** button appears. If bots are turned off in the Orca settings of a host, a notice at the top of the panel explains how to turn them on. Jobs and questions on that host cannot be read, so its bots may appear as idle.

**Localization and accessibility.** The panel follows Orca's language: Korean when Orca is in Korean, English otherwise. Animations are disabled when the system is set to reduce motion.

</details>

## How it works

```mermaid
flowchart TB
  local["Local bots"]
  remote["Bots on paired hosts"]
  worker["Worker process<br>collects, correlates, redacts"]
  panel["Panel<br>renders the timeline"]
  local <-- "Orca runtime" --> worker
  remote <-- "encrypted WebSocket" --> worker
  worker <-- "3 s or 8 s polling" --> panel
```

- **Process isolation.** A dedicated Node.js worker process on the local host collects the data. The panel only renders it.
- **Adaptive polling.** The panel refreshes every 3 seconds while jobs are running and every 8 seconds otherwise, and pauses while hidden. In the background, the worker checks for open questions every minute and for new instructions every 10 minutes.
- **Change detection.** The worker subscribes to the agent status stream on remote hosts and reads every agent state in one request on the local host. It then refetches only the bots and jobs that changed, and rechecks unchanged ones at least once a minute.
- **Limit recheck.** While a chat is stopped by a usage limit, the worker asks Orca once a minute for the usage of the account that chat now uses. It shows "Limit lifted" only if that account has usage left and is not under the limit that stopped the chat. The account name and email are not used.
- **Connection reuse.** Each remote host gets one encrypted WebSocket, closed after 20 seconds without requests.
- **Fault isolation.** One unreachable host does not hold up the others. It is probed in the background and rejoins once it responds.
- **Handoff correlation.** Orca does not record who requested a job. To infer the requester, Bot Flow takes the messages the bot received in the 45 minutes before the job started and scores each one on word overlap, proximity in time and message type. If no message reaches the threshold, it draws no arrow.
- **Incremental rendering.** Only changed DOM nodes are updated, so focus and scroll position survive every refresh.

## Security and privacy

**Bot Flow is read-only.** It never messages your bots or changes their work. There is no telemetry, and data moves only between your own hosts. Before job, item and message text reaches the panel, the worker redacts links, email addresses, phone numbers and strings that look like credentials. Redaction is pattern-based and can miss some. To report a vulnerability, follow the [security policy](.github/SECURITY.md).

| Permission | Purpose |
| --- | --- |
| Trusted worker | Runs the process that reads Orca data, with your user account's access |
| Plugin storage | Saves groups and which ones are collapsed, the selected view, the notification setting and the display language |
| Open workspaces | Navigates to the chat or question you click |
| Notifications | Alerts you to a new question, only if you enable them |

## Limitations

- **Handoff correlation is heuristic.** An arrow is the best match found, not a record kept by Orca.
- **Instructions can be missing or have no timestamp.** Orca returns only the last 100 entries of a chat, without timestamps. Bot Flow shows a time only for instructions that arrived while the panel was open.
- **It relies on an internal Orca API.** If an update breaks compatibility, Bot Flow falls back to the public `orca` CLI, and avatars become initials.
- **Usage limits in a local bot's own chat are not shown.** Orca does not report them. Limits on the jobs delegated to a local bot are shown.
- **Details vary by agent.** Orca provides no transcript for some terminal agents. While running, their jobs show "Working" instead of the current action. The only progress text shown is a progress note, if the bot left one.
- **It is verified on macOS only.** On Windows and Linux, the automated tests pass, but the panel has not been tried there.

<details>
<summary>Technical notes</summary>

<br>

- Instructions are kept in memory only, so restarting Orca clears them.
- A chat message over 250 characters with no image attached cannot be told apart from the prompt of a run the bot scheduled for itself. It counts as your instruction only if it arrived while the panel was open.
- Jobs are linked to instructions by time. An instruction owns the jobs that started after it and before the next instruction to the same bot.
- The internal API is the connection module behind the `orca` CLI. Calling it in-process avoids spawning a command for every read.
- When the panel is in Korean, progress text that is mostly English is hidden. When it is in English, progress text appears in its original language.

</details>

## Development

Bot Flow is written in TypeScript. The panel lives in `panel/`, and the worker that reads Orca lives in `src/`. `worker.mjs` and `index.html` are build artifacts, so do not edit them directly. zod is bundled, so there are no runtime dependencies to install.

Setup, checks and the pull request process are described in [CONTRIBUTING.md](.github/CONTRIBUTING.md). Issues and pull requests are welcome in English or Korean.

Every change merged into `main` raises the last number of the version by one. A big new feature raises the middle number instead.

## License

MIT. Licenses for zod, the Lucide icons and the agent icons taken from Orca are in `licenses/`. Agent logos are trademarks of their respective owners.
