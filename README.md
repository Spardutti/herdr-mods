# herdr-mods

Mods for the [Herdr](https://herdr.dev) desktop app, plus two helpers for running it with WSL.

| Part | What it does | Runs on |
| --- | --- | --- |
| [`agents-status`](#agents-status) | The Agents list grouped by what needs you: **Needs you**, **Working**, **Idle**. F8 jumps to the top one. | any |
| [`release-status`](#release-status) | What's waiting on the dev branch to go to `main`, for the space you're in. In a worktree its header shows the project and a purple **WORKTREE** pill. | any |
| [`dev-apps`](#dev-apps) | The space's browser apps: running or not, a link, Start and Stop. | Linux or WSL spaces with systemd |
| [`blocked-run`](#blocked-run) | Commands auto mode blocked, or Claude asked you to run, with a **Run it** button. | Linux or WSL spaces |
| [`todos`](#todos) | A pop-up todo list per project, on `ctrl-shift-y`. Claude reads and writes the same lists. | Linux or WSL spaces |
| [`crowdtime`](#crowdtime) | A CrowdTime timer box: Start, Stop and Web buttons, right-click to pick the project and task. | a machine named `wsl` with the `crowdtime` CLI |
| [`system-usage`](#system-usage) | WSL's CPU, RAM and swap as bars, updated every 2 seconds. | a machine named `wsl` |
| [`agent-board`](#agent-board) | A layout of agent cards instead of the sidebar. Click one to open its chat. | any |
| [`claude-chat`](#claude-chat) | Claude Code as a chat instead of a terminal: Markdown replies, one line per tool, **Allow** / **Deny** buttons. | a machine named `wsl` with Node and Claude Code |
| [`diagram-view`](#diagram-view) | A chat diagram, big, with zoom and drag. | `claude-chat` |
| [`project-search`](#project-search) | Find a repo under `~/projects` and open a terminal or Claude there, or create a new one. | a machine named `wsl` |
| [`resume`](#resume) | Brings each Claude Code chat back after a reboot or crash. | Linux or WSL |
| [`shutdown`](#shutdown) | Shuts WSL down 2 minutes after you close Herdr. | Windows + WSL |

Built and checked on herdr-app 0.1.16 and herdr-core 0.1.21.

## Installing a Herdr mod

The three mods in `mods/` install the same way:

1. Copy the mod's folder into Herdr's `mods` folder: `~/.config/herdr-app/mods/` (on Windows, `%USERPROFILE%\.config\herdr-app\mods\`).
   Copy the folder, don't symlink it: Herdr doesn't see changes inside a symlinked folder.
2. Check it: `herdr-app check ~/.config/herdr-app/mods/<name>`.
3. Make your own layout to put it in. Don't edit Herdr's `main` layout in place, Herdr restores it on updates:
   `herdr-app do layout.clone --name main --as my-layout`, then `herdr-app do layout.switch --name my-layout`.
4. Edit `~/.config/herdr-app/layouts/my-layout.json` as each mod says below. Herdr redraws as soon as you save.

Or ask the agent in your Herdr window to install it from this repo's link.

## agents-status

Agents grouped by status, with the ones that need you on top. A finished or stuck agent gets a tint and a word (**Done**,
**Blocked**), a working one a spinner, idle ones stay quiet. The agent you're on gets an accent outline.

In your layout, find the block with `"mod": "agents"` and change it to `"mod": "agents-status"`.

To jump to the top agent under **Needs you** with F8, add to the `"global"` section of `~/.config/herdr-app/keys.json`:

```json
"f8": "agents-status.needs"
```

It leaves out what Herdr's own list has beyond that: pins, sub-agents nested under their parent, and the sort menu.

## release-status

For the space you're in: how many merges the dev branch has that `main` doesn't, with their titles, or **All released**.
The dev branch is the first of `develop`, `dev` or `development` the repo has.
Merges of `main` back into it don't count. A red line says when `main` has commits it lacks.
Repos without any of the three say so. Branches other than yours are read from `origin`, so it's as fresh as your last fetch.

## dev-apps

For the space you're in: each browser app, running or stopped, its `localhost` link (click to open it in your browser),
the project's containers, and Start and Stop.

It reads which apps a project has from a small registry file, `~/.config/dev-ports/registry.tsv` on the space's machine
(or the path in `$DEV_PORTS_REGISTRY`). One line per port, tab-separated:

```
# port	project	service
6004	shadowboard	web
5432	shadowboard	postgres
```

`project` is the repo's folder name. Only `web`, `backoffice`, `admin`, and services starting with `storybook` or `docs`
show; databases and APIs stay hidden.

- **Start** runs `docker compose watch` when the compose file has a `develop: watch:` section, else `docker compose up -d`.
  Without a compose file that maps the app's port, it runs the `package.json` script that names the port, with the package
  manager picked from the lock file.
- **Stop** runs `docker compose down`, database included, or stops the scripts it started.
- **Chrome: <name>**, top right, picks the Chrome profile this project opens in. Each click moves to the next
  profile, and each project remembers its own. Until you pick one, it says "last used".
- The link opens in the picked profile, or in your default browser when none is picked.
- **1280** and **1920** open the link in a new Chrome window of that size (1280×800, 1920×1080), in the picked
  profile, else the one you used last. Other windows keep their size. Needs Chrome on Windows.
- Logs go to `~/.cache/dev-apps/<project>/`.
- Start and Stop run as systemd user services, because Herdr ends whatever its own call started. So the space's
  machine needs systemd (in WSL, `systemd=true` in `/etc/wsl.conf`) and lingering: `loginctl enable-linger "$USER"`.

### Putting release-status and dev-apps in a column

Add this to your layout's row that holds the `"main"` block, right after it, for a column on the right:
release on top, apps below.

```json
{
  "id": "project", "type": "column", "size": { "px": 320 }, "min": 240, "max": 600, "background": "chrome",
  "children": [
    { "id": "release", "type": "block", "size": { "weight": 1 }, "content": { "mod": "release-status" } },
    { "id": "apps", "type": "block", "size": { "weight": 1 }, "content": { "mod": "dev-apps" } }
  ]
}
```

## blocked-run

When auto mode blocks a Bash command, or Claude ends a reply with `! <command>` for you to run, the command shows in a
**Commands** box for the space you're in. **Run it** types `! <command>` into that Claude: Claude runs it as your own
command, sees the output and answers. If Claude is busy, it runs when the turn ends. **Dismiss** drops it.

When Claude replies again, the asks you didn't run are dropped; blocked commands stay until you run or dismiss them.

Two parts, with `<repo>` the path of this clone:

1. A Claude Code hook that writes the waiting commands to `~/.config/herdr-blocked/<terminal>.json`. Add to
   `~/.claude/settings.json`, next to any hooks you have:

   ```json
   "PermissionDenied": [{ "hooks": [{ "type": "command", "command": "python3 -I '<repo>/blocked/hook.py'", "timeout": 10 }] }],
   "Stop": [{ "hooks": [{ "type": "command", "command": "python3 -I '<repo>/blocked/hook.py'", "timeout": 10 }] }]
   ```

2. The `blocked-run` mod. Install it like the others and add a block for it, for example under `apps` in the column below:
   `{ "id": "commands", "type": "block", "size": { "weight": 1 }, "content": { "mod": "blocked-run" } }`

## todos

A pop-up todo list for the project you're in. Add a todo, tick it done, click its text to edit it, or × to delete it.
It shows only the list for the folder you're in. A project with no list gets one when you add its first todo.

Each list is a folder in `~/.config/todos/` on the space's machine, one JSON file per todo, so the window and Claude
never overwrite each other's changes.

1. Install the mod like the others. It needs no block in your layout.
2. Add a key to the `"global"` section of `~/.config/herdr-app/keys.json`:

   ```json
   "ctrl-shift-y": "mod.open:todos"
   ```

3. Optional: a small count of todos left, over the top-right of the terminal. Click it to open the list. In your layout,
   on the block with `"tab": "active"` (id `main` in Herdr's default), add:

   ```json
   "floating": [{ "id": "todos-count", "content": { "mod": "todos", "props": { "count": true } }, "edge": "top", "align": "end" }]
   ```

4. Give Claude the skill, from the root of this clone:

   ```sh
   mkdir -p ~/.claude/skills/todos
   cp mods/todos/claude/SKILL.md mods/todos/claude/todos.mjs mods/todos/claude/todo.js ~/.claude/skills/todos/
   ```

## crowdtime

A box titled **Crowdtime** with your timer: the project and the time so far, or **No timer** and `00:00:00`.
**Start** starts a timer on the project and task of your last entry (a day with no task, like Time off, is skipped). **Stop** stops it.
**Web** opens `https://app.crowdtime.lat` in Chrome's `Profile 1`.
Right-click the box to pick a project, then a task: a running timer moves to it, a stopped one starts on it.
It runs `~/.local/bin/crowdtime` on `wsl`, which must be logged in. It asks CrowdTime when Herdr starts and when you press Start or Stop; in between it counts the time itself, so a timer you start or stop elsewhere shows after your next press.

Install it like the others and add a block for it:
`{ "id": "crowdtime", "type": "block", "size": { "px": 124 }, "content": { "mod": "crowdtime" } }`. `layouts/agent-board.json` has it.

## system-usage

CPU, RAM and swap of the machine named `wsl`, as bars that turn yellow at 60% and red at 85%.
It reads `/proc/stat` and `/proc/meminfo` there every 2 seconds.

Install it like the others and add a block for it, for example under `apps` in the column above:
`{ "id": "usage", "type": "block", "size": { "px": 190 }, "content": { "mod": "system-usage" } }`.
Or open it as a pop-up: **System usage** in the command palette.

## agent-board

A layout with no left sidebar. Each running agent is a card that keeps its place; its color shows **Needs you**, **Done**, **Working** or **Idle**.
Click a card, or move to it with the arrow keys and press Enter, to open its chat with your tabs and right column. **← Board** takes you back.
Chats from [`claude-chat`](#claude-chat) show as cards too. Each card has **+ Agent** (a Claude chat in a new tab of that space; on a worktree card, in the repo's main checkout) and **+ Agent in worktree** (a copy of Herdr's New worktree dialog, `mods/worktree-dev`, then Claude there; a new branch starts from `dev`, else `develop`, `main` or `master`, fetched from origin first, then a Claude chat there).
The bar on top filters the cards by status and holds the project search.
A project's cards sit side by side, its main checkout first; a worktree card has a purple **WORKTREE** chip, and its pill in the top strip a purple **⑂ WT**.

Its `claude/merge-develop` folder is a Claude skill: copy it to `~/.claude/skills/merge-develop/` (not the test). In a worktree, tell Claude "merge to develop": it rebases the branch onto your local `develop`, then fast-forwards `develop` to it. Nothing is pushed, and you keep working in the same worktree, now level with `develop`.

Install `mods/agent-board`, `mods/project-search` and `mods/worktree-dev`, then copy `layouts/agent-board.json` into `~/.config/herdr-app/layouts/`.
Switch to it with `ctrl-shift-l`. Merge `mods/agent-board/keys.json` into yours for its keys there: `f1` goes back to the board, `ctrl-k` opens the project search, `ctrl-p` finds an open agent (type, ↑/↓, Enter), `f9` / `f10` or `alt-left` / `alt-right` open the previous / next card's chat, `f8` or `alt-down` the first one that needs you, and `alt-up` closes the open agent like its chip's ✕. Both ask first, with ←/→ to choose; in a worktree the question also offers removing the worktree. Its right column is the one from this repo's mods; change it in the layout to fit yours.

## claude-chat

Claude Code in a chat pane instead of a terminal. It reads like a book at night: warm dark colours of its own, Inter for text (install it on Windows from https://github.com/rsms/inter/releases) and JetBrains Mono for code, using the full width of the pane. Your replies show as bubbles and Claude's as Markdown. While Claude works, a pulsing line under its text says what it does now (`Running npm test`, `Reading main.js`) and for how many minutes; **Esc** stops it. Subagents Claude starts show in an **Agents** box above the input: each one's name, type, current step and minutes, with ✓ or ✕ once it ends, until your next message. **↑** and **↓** in an empty input bring back your earlier messages. Selecting text in a reply copies it. Web links open in the browser; a path written as code (`mods/x/README.md`, `~/notes`, `C:\x`) opens its file in the Windows app for it, or its folder in Explorer; a program or script (`.exe`, `.bat`, `.js`, `.ps1` …) is only shown in Explorer, never run. A `! command` line in a reply shows as a card with **Run**: it runs as you in the chat's folder, shows the exit code and last lines, and sends that to Claude; **In terminal** opens a terminal tab running it instead, for a command that asks for a password or a login; **Done** sends Claude the end of that tab's screen and closes it. **Ctrl+V** a screenshot or drop image files on the chat to send up to 5 images (5 MB each) with your message. When Claude asks to use a tool, a card shows **Allow** and **Deny**. When Claude asks you questions, a card shows each question with its choices as buttons; **Send** passes your picks back and **Skip** declines. The board shows each chat as a card (**Needs you**, **Working**, **Idle**), and a chat you are not looking at, or any chat while Herdr is in the background, sends a pop-up when it needs you or finishes.

A **Skip** button on a command card shrinks it to one line, for a command you ran elsewhere. A ```` ```mermaid ```` block in a reply shows as a diagram; click it to open it big in [`diagram-view`](#diagram-view). A chat shows its newest 20 turns; **Show earlier** at the top adds 20 more, back to 100 turns after a reconnect or `/resume`. With `remoteControlAtStartup` on in `~/.claude/settings.json`, each chat also shows in the Claude app on your phone.

Type `/` for Claude's commands. `/copy` copies Claude's last reply to your clipboard. `/resume` lists this folder's earlier chats (your name for it, else Claude's title, else your first message); ↑ ↓ and Enter open one in this chat.

Ctrl+K → Enter, Ctrl+K → Shift+Enter, the board's **+ Agent** and **+ Agent in worktree** open one.

A small helper runs `claude -p` in WSL, in the project folder, in auto mode, like a terminal Claude switched to it; any permission question it asks shows as a card. It talks to the pane over a local WebSocket guarded by a random token. It starts when you first open the chat's tab, and stops within a minute after you close the tab.

To install it:

1. Copy the helper into WSL: `mkdir -p ~/.claude/claude-chat && cp -r mods/claude-chat/helper ~/.claude/claude-chat/`.
2. Install its diagram library at the locked versions, with install scripts off: `npm ci --prefix ~/.claude/claude-chat/helper --ignore-scripts`.
3. Install the mod like the others, and `mods/diagram-view` with it.

A chat keeps its messages through a mod reload, closing Herdr and a reboot: the helper saves the chat's Claude session and continues it with `--resume`. The helper sends a heartbeat every 10 seconds; a chat that hears nothing for 25 seconds reconnects when you click it or send a message.

## diagram-view

A big pop-up for a chat's diagram. Drag or scroll to move it; **Ctrl+scroll**, a trackpad pinch or **+** / **−** zoom it from 25% to 600%; **Fit** puts it back. **Esc** or **✕** closes it. [`claude-chat`](#claude-chat) opens it; it does nothing alone.

## project-search

A pop-up listing every git repo under `~/projects` on the `wsl` machine (up to 4 folders deep). Type to filter.
**Enter** or a click starts a Claude chat there ([`claude-chat`](#claude-chat)), **Ctrl+Enter** opens a terminal there: in the project's open space, or in a new one.
**Shift+Enter** opens the New worktree dialog for that project (`mods/worktree-dev`); a Claude chat opens in the new worktree.
Type a name no repo has, like `my-app`, and the last row is **Create my-app**: it runs `git init -b main ~/projects/my-app` and opens it the same way.

## resume

The Herdr app brings terminals back after a reboot or a crash, but as plain shells. This brings each Claude Code chat
back in its terminal by itself.

- A Claude Code hook saves each terminal's session id to `~/.config/herdr-resume/<terminal>.json`, and deletes it when
  Claude exits cleanly. It also drops records of terminals that are gone.
- A line in `~/.bashrc` types `claude --resume <id>` into a terminal's first shell when it has a record.

Needs Python 3 (standard library only) and bash. Install, with `<repo>` the path of this clone:

1. Add the hook to `~/.claude/settings.json`, next to any hooks you have:

   ```json
   "hooks": {
     "SessionStart": [{ "hooks": [{ "type": "command", "command": "python3 -I '<repo>/resume/hook.py'", "timeout": 10 }] }],
     "SessionEnd": [{ "hooks": [{ "type": "command", "command": "python3 -I '<repo>/resume/hook.py'", "timeout": 10 }] }]
   }
   ```

2. Add to the end of `~/.bashrc`: `source <repo>/resume/on-shell-start.sh`

New Claude sessions are saved from then on.

## shutdown

Closing Herdr leaves WSL running: herdr-core keeps your terminals alive, along with Docker and everything else. This
watcher checks once a minute whether `herdr-app.exe` runs. Once it's been closed for 2 checks in a row, it stops Herdr's
Windows core (which would start WSL again within seconds) and runs `wsl --shutdown`.

**It stops everything in WSL**, Docker and running agents included. With `resume` installed, your chats come back
when you open Herdr. If you use WSL without Herdr open, WSL shuts down after 2 minutes.

Needs systemd in WSL. Install, from this clone:

```sh
mkdir -p ~/.config/systemd/user
sed "s#%h/projects/personal/herdr-mods#$PWD#" shutdown/herdr-watch.service > ~/.config/systemd/user/herdr-watch.service
systemctl --user daemon-reload
systemctl --user enable --now herdr-watch.service
loginctl enable-linger "$USER"
```

To turn it off: `systemctl --user disable --now herdr-watch.service`.

## Tests

```sh
node --test mods/*/*.test.js
python3 -m unittest discover -s resume
python3 -m unittest discover -s shutdown
python3 -m unittest discover -s blocked
```

`dev-apps` and `release-status` are ported from the `dev-apps` and `branch-status` mods in
[claude-mods](https://github.com/Spardutti/claude-mods), tests included.

## License

MIT
