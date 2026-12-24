# Security policy

## Reporting a problem

Please do not report security problems in public issues or pull requests. Use [Security → Report a vulnerability](https://github.com/yjun1806/OrcaBotFlow/security/advisories/new) instead. English and Korean are both fine.

Include the Bot Flow and Orca versions, your operating system, and steps that reproduce the problem. Leave out your real bot names, chats and credentials.

Bot Flow is maintained by one person in their spare time, so there is no guaranteed response time and no bug bounty. Confirmed problems are fixed in the next release, and you are credited if you wish.

## What counts

Bot Flow runs as a trusted worker, with the access of your own user account. These are security problems:

- Data leaving your own hosts
- Text from a bot, a chat or a remote host that runs code in the panel or the worker
- Bot Flow changing a bot, a job, a chat or a file, or doing anything beyond the [permissions it lists](../README.md#security-and-privacy)

Redaction is best effort. A credential or email address that slips through on your own screen is a bug: open a regular issue with a made-up value in the same format.

Report problems in Orca itself through [Orca's security policy](https://github.com/stablyai/orca/security/policy).

## Supported versions

Only the latest release gets fixes.
