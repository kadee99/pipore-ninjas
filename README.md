# Pipore Ninjas

**Agents at Work · Olostep × Dev Weekends · Lahore · December 12–13, 2026**

Karem Azzam and Ahmad Dayoub are exploring a sales assistant for a Lahore electronics store. When someone brings a cheaper listing, can the salesperson verify the exact model and find a fair offer while the customer waits?

**Start here → [Shared progress and next steps](PROGRESS.md)** · [Working agreement](AGENTS.md)

**Planning stage.** This repository contains the team handoff. The working title is MatchKaro. No application or live integration is included yet.

| Start here | Contents |
| --- | --- |
| [Ahmad and Claude Code handoff](CLAUDE.md) | Current instructions, business case, sources, team responsibilities, interface, tests and demo |
| [Olostep guide](OLOSTEP.md) | Developer connections, proposed API usage, credit estimates, error handling and organizer questions |

## Read the handoff in Claude Code

From a new directory, clone this public repository and launch Claude Code inside it.

```sh
git clone https://github.com/kadee99/pipore-ninjas.git
cd pipore-ninjas
claude
```

If already cloned, check your working tree and use the latest main branch. In Claude Code, use `/memory` to check that the root instructions are loaded. Paste this request to start.

> Read the latest PROGRESS.md, AGENTS.md, CLAUDE.md and OLOSTEP.md in full. Confirm which commit you read. Brief Ahmad on the business problem, the two possible offers, his responsibilities, and what needs to be agreed with Karem. Stay in planning mode. Do not edit files, connect accounts or spend credits.

For a chat-only client, open the linked Markdown files and attach their contents if GitHub access is unavailable. Reading a local checkout requires no repository settings access or Olostep key.

## Proposed Olostep role

The agent would read both listings with Scrape, discover comparable offers through Search and Map, and use Answers for unresolved product questions. Every suggested price would lead back to a dated source and a manager's review. This is an independent concept based on [Lahore Centre's published policy](https://www.lahorecentre.com/pages/price-matching-policy).

The submission is due **Sunday, December 13 at 10:00 AM PKT**. Before submission, document the working application, verified Olostep usage and public demos here.
