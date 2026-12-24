<!-- English or Korean, either is fine. 한국어로 써도 됩니다. -->

## ELI5

<!-- Explain the change to someone who uses Bot Flow but has never read its code. Two or three sentences, no jargon. -->

## Problem

<!-- What goes wrong today, and for whom? -->

## What changed

<!-- Before and after, as the user experiences it. Then the mechanism you changed, not just the symptom. -->

## Why this way

<!-- Which alternatives did you consider, and why is this one better? -->

## Linked issue

<!-- New features need an issue first, so we can agree on the idea before you build it. For anything else without an issue, replace the line below with N/A. -->

Fixes #

## Visual proof

<!-- Required when anything on screen changes: before and after, in the light and the dark theme. Use a video for motion. -->
<!-- Sample data only. Run `bun run build`, then `bun demo/build.ts`, to get the panel with a made-up team. Never post your real bots, chats or hosts. -->
<!-- Drag the files into this box instead of committing them. If nothing on screen changes, write "N/A" and say why. -->

## Testing

<!-- How did you verify this? Give steps a reviewer can follow, your operating system, and whether your bots were local, remote or both. -->

- [ ] I installed this build in Orca and used it with real bots
- [ ] I added or updated tests, or explained above why not
- [ ] Every new test fails without this change

## Privacy and access

<!-- Bot Flow is read-only and runs with the user's own account. Does this change:
- show, store or send any data it did not before?
- show text that does not go through the redaction in src/util/secrets.ts?
- ask Orca for a new permission, call a new Orca API or start a new process?
- write anything to a bot, a job or a chat?
Most PRs need one line: finish the sentence below. -->

None, because

## Performance

<!-- Does anything run more often, do more work or use more memory? Consider:
- the refresh every 3 or 8 seconds, and what the worker does while the panel is closed
- the number of requests to remote hosts
- DOM updates and animations that never stop
- many bots, many jobs and long chats
Most PRs need one line: finish the sentence below. -->

None, because

## Risk

<!-- What could this break, and for whom? Name the riskiest part and what users would see. Say whether a plain revert undoes it, or what it would leave behind, such as saved groups. -->

**Level:** <!-- Low, Medium or High -->

## AI disclosure

<!-- Which AI model or agent helped, and with what? Write "None" if you did not use one. You are responsible for every line either way. -->

## Checklist

- [ ] This PR does one thing
- [ ] `bun run check`, `bun run test` and `bun run build` pass, and the rebuilt `worker.mjs` and `index.html` are committed
- [ ] The version is one above `main` (`bun run bump`)
- [ ] New text on screen is in both English and Korean, and both READMEs are up to date
- [ ] There are no real bot names, chats, hosts or paths in the code, tests or screenshots
- [ ] I reviewed the whole diff myself
