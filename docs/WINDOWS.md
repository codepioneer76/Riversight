# RIVERSIGHT on Windows with VS Code

These steps were written for Windows 10 or 11. The commands themselves were run on Linux with Node.js 22; nobody has yet followed this guide
on a Windows computer. If a step fails, note the message and the step number.

## 1. Install three programs, once

| Program | From | Notes |
|---|---|---|
| Node.js, version 22 LTS or later | https://nodejs.org | Take the Windows installer (.msi) and keep its defaults. Version 22.13 or later is needed for storage on the server |
| Git | https://git-scm.com | Keep the defaults |
| Visual Studio Code | https://code.visualstudio.com | Add the ESLint and Tailwind CSS IntelliSense extensions if you like |

Close and reopen VS Code after installing. In **Terminal > New Terminal**, check:

```powershell
node --version    # v22.13.0 or later
npm --version
git --version
```

If `npm` answers that **running scripts is disabled on this system**, choose one of these:

- type `npm.cmd` in place of `npm`, everywhere in this guide; or
- click the small arrow beside **+** in the terminal and choose **Command Prompt**; or
- allow local scripts for your own account: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## 2. Get the new version without losing yours

First look at what you have. In the folder of your present copy:

```powershell
git status --short
git log --oneline -3
```

If `git status` lists files that you changed, keep them before anything else: `git switch -c my-own-changes`, `git add -A`,
`git commit -m "My own changes"`.

**With the bundle** (one file that holds the whole history). Replace the path with where you saved it:

```powershell
git fetch "C:\Users\you\Downloads\riversight-2.0.0-alpha.8.bundle" upgrade/riversight-2.0:upgrade/riversight-2.0
git switch upgrade/riversight-2.0
```

Your `main` branch stays as it was. If Git says that the branch exists already and cannot be moved forward, fetch it under another name:
write `upgrade/riversight-2.0:riversight-alpha8` and switch to `riversight-alpha8`.

**With the ZIP.** Right-click it, **Extract All**, into a new folder such as `C:\Projects\riversight`. Do not extract over the old folder.
A short path without OneDrive avoids most trouble with long file names.

Then open the folder in VS Code: **File > Open Folder**.

## 3. Start it

```powershell
npm ci
npm run dev
```

`npm ci` takes a few minutes the first time and creates `node_modules`. Open http://localhost:3000. Stop with **Ctrl+C** in the terminal.

For daily use the built version is much faster:

```powershell
npm run build
npm start
```

Windows Firewall may ask about Node.js. **Private networks** is needed only to open RIVERSIGHT from another device, for example a phone on
the same Wi-Fi at `http://<address of your computer>:3000`. `ipconfig` shows the address.

### What you should see

| Command | At the end |
|---|---|
| `npm ci` | `added … packages`, about 600, then `found 0 vulnerabilities`. Warnings about old packages do no harm |
| `npm run dev` | `Ready in …` and `Local: http://localhost:3000` |
| `npm run build` | A list of routes with ○ and ƒ, and no red line |
| `npm start` | `Ready in …` |

In the browser: the Command center, with a map or a grid, the word **Simulated** under the title, and `2.0.0-alpha.8` at the bottom right.

## 4. Check that everything works

```powershell
npm run check                      # types, lint and all tests without a browser
npx playwright install chromium    # once
npm run test:e2e                   # browser tests, about 10 minutes
```

`npm run check` ends with a line `Tests … passed` and no `failed`. The figures of the last run on Linux are in [TESTING.md](TESTING.md); yours should be the same.

The browser tests start their own copy on port 3111.

## 5. Optional: storage on your computer

```powershell
npm run storage:on
npm run build
npm start
```

The token is in `.env.local`. Never send that file to anybody. To set a value for one terminal only, PowerShell writes it differently from
the examples for Linux:

```powershell
$env:RIVERSIGHT_NOTIFY_URL = "https://example.org/hook"
npm start
```

## 6. Tell what happened

**This list is waiting for you.** Nobody has run this version on Windows, so requirement O11 stays open until these boxes are filled.

| No. | Step | Result | Message, if it failed |
|---|---|---|---|
| 1 | `node --version` | | |
| 2 | `npm ci` | | |
| 3 | `npm run check` | | |
| 4 | `npm run build`, then `npm start` | | |
| 5 | Command center opens, and the map shows real streets | | |
| 6 | 3D reach turns smoothly | | |
| 7 | Data studio, “load a real record”, then Your data | | |
| 8 | Design studio, “Published method…”, boulder spur, Verify, “Check the examples” | | |
| 9 | Settings, Download backup, then restore it | | |
| 10 | `npm run test:e2e` | | |

## When something goes wrong

| What you see | What to do |
|---|---|
| `npm ci` stops with `EPERM` or `EBUSY` | Stop `npm run dev`, close other terminals, delete `node_modules`, run it again. An antivirus program can hold files too |
| `Port 3000 is in use` | `npm run dev -- -p 3001`, or find the program: `netstat -ano`, then look for `:3000` |
| `Unsupported engine` or `node:sqlite` is not found | Node.js is too old. Install 22 LTS |
| The map shows a grid | OpenStreetMap could not be reached. Look at the network, then choose **Try again** |
| The 3D view stays empty | Turn on hardware acceleration in the browser's settings, or use the plan |
| Every file looks changed in Git | Line endings. `git config core.autocrlf true`, then `git status` again. Do not commit those changes |
| A path is too long | `git config --global core.longpaths true`, and a folder close to `C:\` |
| Work from the old version is missing | It is kept by the browser for one address. Open the same address as before, for example port 3000 and not 3001 |

Before you clear the browser or change computers: **Settings > Download backup**.
