# Bot Flow

[한국어](README.ko.md)

When several Orca bots work together, Bot Flow shows in one panel who is doing what right now, and who asked for it.

![Bot Flow with a made-up team, in the light and dark themes](assets/flow.png)

- Bots waiting for your answer come first. With the panel closed, the count still shows in Orca's status bar.
- What you told a bot appears as a black bubble, and a git-style graph shows which bot and which job it led to.
- Below the "Now" line is what is running.
- Click a bot to open its chat.
- See the bots on this computer and on every computer paired with your Orca.

## Getting started

The first time you open the panel, it asks which bots to watch. None are selected. Click the bots you want, then Done. A bot belongs to one group, and each group gets its own timeline. To change this later, use the settings button to the left of Pause.

Names and faces are the ones you set in Orca. The panel is in Korean when Orca is in Korean, and in English otherwise.

## Reading the panel

**Waiting for your answer.** At the top of each group, longest wait first. Click one to open the question in Orca, where you can answer it. Items you snoozed in Orca are left out.

**Above "Now".** A graph of where each running job came from. Every bot has a vertical lane, and time runs from top to bottom. A black bubble is something you said, and its tail points to the lane of the bot you said it to. Up to five are shown: what led to the jobs running now, and anything you said in the last 30 minutes. If you attached pictures, their number is shown. Click one for the full text. The bots and jobs it led to stay lit and the rest fades. A ring marks when a job started, and the arrow into it comes from the bot that asked for it. Faded arrows are context passed along later. What one bot sends within the same minute shares a row. Work asked for by a bot outside the group has a ring but no arrow. Bots that work alone are not in the graph. If you asked for their work, the card says "Asked by you".

**Below "Now".** One card per working bot. Click a job to see, in order, who asked for it, what it has received since and what it is doing now. The icon before the job's name is the agent running it, and the icon on the right is the kind of work: running a command, editing, reading and so on. The speech bubble opens that bot's chat.

**At the bottom.** Waiting jobs and idle bots. Next to an idle bot is the number of jobs it has delegated, or the time of a run scheduled within a day. Bots on a computer that could not be reached are listed as "Not read", not as idle.

To close what you opened, click "Show less", press Esc or click an empty spot.

## With the panel closed

When a bot you chose is waiting for your answer, the count appears in Orca's status bar. Click it to open the question that has waited longest. When nothing is waiting, nothing is shown. Desktop notifications are off until you turn them on, at the bottom of the screen where you choose bots.

## Permissions

| Permission | Used for |
| --- | --- |
| Plugin storage | Your groups, what you folded, lane colors and the notification setting |
| Open workspaces | Opening the chat or question you click |
| Notifications | Only if you turn them on: a bot has started waiting for your answer |

Bot Flow never messages your bots or changes their work. It reads only from your own computers and sends nothing anywhere else. Links, email addresses, phone numbers and anything that looks like a secret are removed before they reach the screen.

## Good to know

- **Who asked for a job is an estimate.** Orca does not record it. Bot Flow picks the best match, by title and text, among messages received in the 45 minutes before the job started, and leaves it blank when none fits well.
- **Something you said may be missing, or have no time.** Orca returns only the last 100 entries of a chat, without times. Bot Flow remembers what it reads while it is running, and shows a time only for what arrived while it was watching. Restarting Orca clears that memory. Text over 250 characters without a picture looks the same as a run a bot scheduled for itself, so it counts as yours only if it arrived while being watched. The jobs that light up when you click a bubble are an estimate too: the ones that started after you said it and before you said the next thing.
- **It uses a part of Orca that is not a public API.** To avoid launching a command for every read, it uses the connection module behind the `orca` command. If an Orca update breaks that, it falls back to the public `orca` command, and faces become the first letter of each bot's name.
- **Tested on macOS only.** It is written to find Orca on Windows and Linux too, but has not been run there yet.
- In Korean, the English a bot mutters between Korean sentences is left out. In English, bots' words are shown as written, untranslated.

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

Versions start at 0.0.1 and only the last number goes up, once for every change that reaches `main`.

## License

MIT. The licenses of zod, the Lucide icons and the agent icons taken from Orca are in `licenses/`. Agent logos are trademarks of their owners.
