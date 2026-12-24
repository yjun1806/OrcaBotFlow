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
  <a href="#when-it-helps">When it helps</a> ·
  <a href="#what-you-see">What you see</a> ·
  <a href="#reading-the-panel">Reading the panel</a> ·
  <a href="#what-it-may-do">Privacy</a> ·
  <a href="#good-to-know">Limits</a> ·
  <a href="README.ko.md">한국어</a>
</p>

**Bot Flow shows your [Orca](https://onorca.dev) bot orchestration as one live timeline.** When one bot hands work to others, you see, without opening a single chat, who is working on what, who asked for it, who is waiting for you, and why the rest have stopped.

It covers the bots on this computer and on every computer paired with your Orca.

## When it helps

| When | What Bot Flow shows you |
| --- | --- |
| **One bot orchestrates the others** | Who got which part, and who is on it now. Click what you said, and only the jobs it led to stay lit |
| **You come back after an hour away** | The questions waiting for you are at the top, longest wait first. What is still running is right below |
| **A bot has gone quiet** | Whether it is idle or stopped. If stopped, what it is waiting for and since when, or that its session has exited |
| **You are busy with something else** | The number of questions waiting stays in the status bar. You can turn on notifications too |
| **Your bots run on several computers** | All of them in one panel, each marked with the computer it runs on |
| **You run several orchestrations at once** | One timeline per group, so their work does not mix |

Bot Flow does not orchestrate anything itself. Your bots split up the work and hand it on, and Bot Flow shows it. It is not a history or a usage report either: you see the present, and only as much of the past as led to it. If you work with one bot in one chat, you do not need it.

## Install

```sh
orca plugin install yjun1806/OrcaBotFlow
```

Orca lists what the plugin may do and prints a second command that approves it. Run that command, open **Bot Flow** in the right sidebar and pick the bots to watch. Nothing is selected until you choose.

## What you see

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/use-dark.webp">
  <img src="media/use-light.webp" align="right" width="400" alt="The panel in use: a click on a black bubble lights the job it led to, a new job arrives with an N badge, a finished job leaves, and the bot that stopped says what it is waiting for.">
</picture>

**Your answer comes first.** Bots with a question for you sit at the top, longest wait first. One click opens the question in Orca. With the panel closed, the count stays in the status bar.

**What you said is on the timeline.** Each thing you told a bot is a black bubble on that bot's lane. Point at it to read it. Click it, and only the work it led to stays lit.

**Handoffs are lines.** An arrow runs from the bot that asked to the bot that started. The line keeps flowing for as long as the job is running.

**Running work is below "Now".** One card per bot, with the agent on the job, what it is doing this second and for how long. Anything that started within the last minute carries an **N**.

**Stopped bots say why.** One line each: what they are waiting for and since when, or that the session has exited.

<sub>The panel in every picture is the real one. The team and its work are made up.</sub>

<br clear="right">
<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Follow what you said</h3>
      <p>Click a bubble. The jobs that came from it stay lit, even when they were passed on to another bot.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/said-dark.webp">
        <img src="media/said-light.webp" width="100%" alt="A bubble is open and two paths are lit, from the bubble to River and on to Moss. The rest is faded.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Look inside a job</h3>
      <p>Click a job for its story in order: who asked, what arrived since, what it is doing now.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/job-dark.webp">
        <img src="media/job-light.webp" width="100%" alt="An open job lists, in order, who asked for it, an answer from River, a problem reported by Moss, and what it is doing now.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>See why a bot stopped</h3>
      <p>Click a stopped bot for everything it is waiting for, with a button to its chat.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/stop-dark.webp">
        <img src="media/stop-light.webp" width="100%" alt="Three stopped bots. Moss is open and lists two things it is waiting for.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>Group bots your way</h3>
      <p>Each group gets a timeline of its own. Names and faces are the ones you set in Orca.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="media/pick-dark.webp">
        <img src="media/pick-light.webp" width="100%" alt="The screen for choosing bots: a Shop group with four bots and a Personal group with two.">
      </picture>
    </td>
  </tr>
</table>

## Reading the panel

Colors mean one thing each: **black** is you (white in the dark theme), **orange** is your turn, **a bot's color** is work going on now, and **gray** is between bots.

| On screen | What it means |
| --- | --- |
| Black bubble | Something you said to the bot on that lane. A number means you said several things in a row |
| Ring | A job started here |
| Gray arrow | One bot asked another for this job. A faded arrow is context sent along later |
| Moving dashes | The job is still running, down to its card |
| Orange card | A bot is waiting for your answer |
| **N** | Started within the last minute |
| Icon before a job | The agent doing it, such as Claude or Codex |
| Icon after a job | The kind of work: running a command, editing, reading, thinking, waiting for a result |

Click a face at the top to keep only that bot's work and what it handed on. To close anything you opened, press Esc, click an empty spot or click "Show less".

<details>
<summary>Every part of the panel, in detail</summary>

<br>

**Bubbles.** Up to five are shown: what led to the jobs running now, and anything you said in the last 30 minutes. If you attached pictures, their number is shown.

**The graph.** Every bot that gives or receives work has a lane, and time runs from top to bottom. What one bot sends within the same minute shares a row. Work asked for by a bot outside the group has a ring but no arrow. Bots that work alone are not in the graph. If you asked for their work, the card says "Asked by you".

**Stopped and idle.** A bot with nothing running is either stopped or idle. Stopped means it has a job that waits or a session that has exited, or it noted in Orca what it is waiting for. The rest are idle, shown with the number of jobs they have delegated or the time of a run scheduled within a day. Bots on a computer that could not be reached are listed as "Not read", not as idle.

**Changing groups.** Use the settings button to the left of Pause. A bot belongs to one group. Click a group's title to fold it.

**Status bar and notifications.** When a bot you chose is waiting for your answer, the count appears in Orca's status bar, and a click opens the question that has waited longest. When nothing is waiting, nothing is shown. Desktop notifications are off until you turn them on, at the bottom of the screen where you choose bots. Items you snoozed in Orca are left out.

**Language and motion.** The panel is in Korean when Orca is in Korean, and in English otherwise. When your system is set to reduce motion, things change without animation.

</details>

## What it may do

**Bot Flow only reads.** It never messages your bots or changes their work, and it sends nothing anywhere outside your own computers. Links, email addresses, phone numbers and anything that looks like a secret are removed before they reach the screen.

| Permission | Used for |
| --- | --- |
| Plugin storage | Your groups, what you folded, lane colors and the notification setting |
| Open workspaces | Opening the chat or question you click |
| Notifications | Only if you turn them on: a bot has started waiting for your answer |

## Good to know

- **Who asked for a job is an estimate.** Orca does not record it. Bot Flow picks the best match, by title and text, among messages received in the 45 minutes before the job started. When none fits well, it leaves the job without an arrow.
- **Something you said may be missing, or have no time.** Orca returns only the last 100 entries of a chat, without times. Bot Flow shows a time only for what arrived while it was running.
- **It uses a part of Orca that is not a public API.** If an Orca update breaks that, it falls back to the public `orca` command, and faces become the first letter of each bot's name.
- **Tested on macOS only.** It is written to find Orca on Windows and Linux too, but has not been run there yet.

<details>
<summary>More about these limits</summary>

<br>

- Bot Flow remembers what you said while it is running. Restarting Orca clears that memory.
- Text over 250 characters without a picture looks the same as a run a bot scheduled for itself, so it counts as yours only if it arrived while being watched.
- The jobs that light up when you click a bubble are an estimate too: the ones that started after you said it and before you said the next thing.
- The part of Orca that is not public is the connection module behind the `orca` command. Using it avoids launching a command for every read.
- In Korean, the English a bot mutters between Korean sentences is left out. In English, bots' words are shown as written, untranslated.

</details>

## Development

Written in TypeScript. The panel is in `panel/`, and the code that reads Orca is in `src/`. `worker.mjs` and `index.html` are bundled from them, so do not edit those two directly.

```sh
bun install
bun run check   # type check
bun run test
bun run build
orca plugin validate .
bun run bump    # raise the last number of the version by 1
```

`bun demo/build.ts` writes the panel with a made-up team to `demo/out/index.html`, which opens in any browser. The picture at the top of this page is `demo/hero.html`.

Versions start at 0.0.1 and only the last number goes up, once for every change that reaches `main`.

## License

MIT. The licenses of zod, the Lucide icons and the agent icons taken from Orca are in `licenses/`. Agent logos are trademarks of their owners.
