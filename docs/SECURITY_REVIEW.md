# Security review

What was looked at for version 2.0.0-alpha.8 on 27 December 2026, what was found, and what is left. **The reviewer is the author. No outside person has reviewed it**, so requirement M11 stays open.
Packages, licences and the list of protections with their tests are in [DEPENDENCIES_AND_SECURITY.md](DEPENDENCIES_AND_SECURITY.md).

## What there is to protect

| Thing | Where | Who can reach it |
|---|---|---|
| The user's work | The browser's own store | Anyone who can use that browser profile |
| Readings, copies of browsers, log | `riversight.db`, only with storage on | Whoever has the token, or the files of the computer |
| The right to add readings | A key for each sender | Whoever holds the key. It can add, not read |
| The professor's document | The browser's own store, separate | Nobody else. It is in no backup and no request |

The design assumes one owner and a few trusted people on one computer or a private network. **It is not made for a public site with storage on.**

## Requests that were tried against the built program

| Request | Answer |
|---|---|
| Reading series without a token | 401 |
| `../../etc/passwd` in the address of a copy, and in the address of a static file | 404 |
| `/.env.local`, `/riversight.db`, `/package.json`, `/src/server/access.ts` | 404 |
| SQL inside a station code or a number | 400, nothing stored |
| A limit of 99,999,999,999 rows | 400 |
| Damaged JSON; text instead of JSON; 3 MB | 400; 415; 413 |
| `__proto__` and `constructor` inside JSON | 400 |
| A request started by a page of another site | 403, and no header that would allow it |
| TRACE, and PUT where none is meant | 405 |
| `<script>` in a fault report | Stored as text, shown as text |
| 320 requests in a minute | 33 of them got 429 |

The same rules are tested for good in `src/server/server.test.ts`, `src/server/senders.test.ts` and `src/server/limit.test.ts`.

## Area by area

| Area | Finding |
|---|---|
| Packages | `npm audit`: no known fault. Lockfile present; `npm ci` installs exactly those versions |
| Access | One token, compared in constant time, exchanged for a cookie (`HttpOnly`, `SameSite=Strict`, `Secure` behind HTTPS). The cookie does not hold the token. Keys of senders are stored as a mark (SHA-256), shown once, bound to a station if wanted, and can be ended |
| Input | Every body and query is checked by hand-written readers with limits. A faulty submission stores nothing |
| Files | Size limits, no parser that runs content, no pages or scripts from a file. KML is read as XML without loading what it links to |
| Formulas typed by the user | Read by a parser of its own (`src/lib/river-training/expression.ts`). No `eval`, no `new Function` and no HTML made from text in `src/`, apart from the fixed line that sets the theme: `src/test/documents.test.ts` looks for them |
| Database | Prepared statements only. Folder and file belong to the user who starts the program |
| Error messages | A fixed sentence. Details go to the server's own output |
| Log | Holds time, action, station, sender, result. No token, key or reading |
| Settings | Read from the environment. `.env.local` is ignored by Git; `.env.example` holds no secret. Only names that start with `NEXT_PUBLIC_` reach the browser |
| Secrets in the history | A search of all commits for the usual forms found none, apart from the made-up tokens of the tests |
| Pages | Content-Security-Policy, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, no framing by other sites |
| What leaves the computer | Map tiles, events to one address if set, faults to the own server if switched on. Nothing else |

## Found and corrected in this version

| Fault | Correction |
|---|---|
| The name of a sender in the log was only what it said about itself | A key for each sender. The log says whether the name was proven |
| Every device needed the main token, which can also read and delete | Keys that can only add readings |
| Reading one day of a large series was slow enough to block the server | 182 ms became 6 ms; see [PERFORMANCE.md](PERFORMANCE.md) |

## Accepted, with the reason

| Risk | Reason | What would remove it |
|---|---|---|
| Inline scripts are allowed (`'unsafe-inline'`) | Next.js starts static pages with them | Pages made for each request, with a nonce |
| No accounts or roles | Nobody asked for more than one user | A decision, then an account system |
| Reading is not logged | It would need accounts to mean anything | The same |
| Data on the disk is not encrypted | One file on a computer that its owner controls | Encryption of the disk |
| The token never expires by itself | Change it in `.env.local` | Accounts |
| The limit of requests is kept in memory | One process, one computer | A proxy in front |

## Before a public address

Switch storage off, or put HTTPS and a login in front ([deployment.md](deployment.md)); choose a map service with a contract; let another person repeat this review.
