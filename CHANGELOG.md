# Changelog

## [3.3.0] — 2026-12-06

Improvements based on what users of pet, break-reminder and Claude Code companion tools ask for most.

### Added
- **Breaks you can't miss, and can answer**: a status bar nudge (`💧 Water?` / `🙆 Stretch?`) stays until you pick
  done, snooze 15 min, or skip. If the bear is off screen, the reminder comes as a notification instead of disappearing
  (`butter.pet.reminderStyle`: auto / bubble / notification).
- **Self-care feeds the bear**: drinking water or stretching gives +5 XP and +1 🍯 (up to 12 a day each).
  Petting the bear during a stretch reminder counts as done.
- **Pause Break Reminders for 1 Hour** command. Today stats now count stretches and skipped breaks.
- **Claude Code in the status bar**: spinner while working, amber "Claude needs you" (click to jump to its terminal),
  red on failure (`butter.claude.statusBar`). New **Go to Claude Code Terminal** command.
- **Welcome walkthrough** ("Meet Butter Bear") opens once for new users.
- Bear progress syncs across machines with Settings Sync.

### Fixed
- With several windows open, every window used to remind you; now only the focused one does.

## [3.2.1] — 2026-12-06

### Fixed
- The pixel bear is revealed once on first run: the view started collapsed at the bottom of the Explorer and was easy to miss.
- Smaller extension icon (256 px) so the VS Code Marketplace accepts the upload.

## [3.2.0] — 2026-12-05

### Added
- **Two new themes**: **Butter One** (One Dark Pro's slate palette with golden keywords) and **Butter Bearded**
  (Bearded Theme's deep navy and neon accents, warmed with honey). All tokens ≥ 4.7:1.
- **The bear grows up**: starts as a ~20 px newborn cub and grows smoothly to a ~30 px adult with XP.
  New settings `butter.pet.cubHeight` / `butter.pet.adultHeight` (replace `butter.pet.size`).
- **Claude Code buddy**: `Butter: Connect Claude Code to the Bear` installs loopback-only hooks (backup first, your hooks
  kept). The bear shows thinking / editing / running / finished / failed, jumps when Claude needs your OK, and clicking
  it brings Claude's terminal to the front. Notification after 30 s if VS Code isn't focused. Away digest in the
  welcome-back message. +10 XP per finished task.
- **Play**: drag & drop the bear, rub to pet, cursor chase, up to two bear friends that greet each other.
- **Health**: water log 💧 with daily goal, rotating stretch tips, `Butter: Stretch Now`, calm bear during focus.
- **Today** stats in Bear Stats. Typing-speed sweat. Night and sleepy moods. Optional procedural sounds.
- New hats (bow, flower, santa, cap, top hat) and the panda coat. `Ctrl+Alt+B` hides / shows the bear.
- Store page with screenshots of every theme.

## [3.1.0] — 2026-12-05

### Added
- **Pixel Bear**: a procedural pixel-art bear in the Explorer sidebar (webview view, movable to the panel).
  - Idles, blinks, wanders, sleeps when you're away, taps paws while you type.
  - Celebrates clean saves and long passing terminal commands; worries on save errors and failed commands.
  - Click to pet (hearts), double-click to hop, click the ground or **Play** to throw a ball it chases.
  - Eats a honey pot when fed; daily coding streak 🔥; "welcome back" recap after 10+ min away.
  - Focus sessions (default 25 + 5 min) with status-bar countdown; +30 XP, +2 honey per session; stretch break.
  - Gentle water / stretch reminders after each hour of active coding (`butter.pet.reminderMinutes`, 0 = off).
  - Hats unlocked by growth stage (beanie, party, bow, chef, wizard, crown); coats (honey, cocoa, polar, grizzly); sizes.
  - Commands: Show Pixel Bear, Start / Stop Focus Session, Choose Bear Hat, Rename Bear.
  - Respects reduced-motion (no wandering or jumps).

### Fixed
- **Unreadable comments** in Midnight (1.85:1 → 5.06:1) and Storm (2.45:1 → 5.03:1). Same hue, raised lightness.
- Comments in Dark, Soft, Mocha, Rose, Forest and AMOLED also raised to ≥ 4.5:1 (WCAG AA). CodeLens and folding
  controls, which shared the comment colour, get the same fix.
- Same comment fix applied to the Zed, Neovim and JetBrains ports and the site preview.
- Typing in Output panels no longer counts as coding activity.

---

## [2.0.0] — 2026-03-20

### Added
- Three complete theme variants: Butter Dark (flagship), Butter Light (warm parchment), Butter Soft (desaturated 2am mode)
- Butter Bear companion in the status bar with state machine (idle, coding, thinking, resting, celebrating, morning)
- Morning greeting on first activation of each day
- Semantic token highlighting (`semanticHighlighting: true`) for all three themes
- Complete terminal color harmony — ANSI colors match the warm palette
- Full workbench coverage: titleBar, activityBar, sideBar, tabs, statusBar, breadcrumbs, notifications, quickInput, menu, scrollbar, minimap, panel, peekView, diffEditor, mergeEditor, debugConsole, welcomePage
- Syntax coverage for JS/TS, Python, Rust, Go, Ruby, Java, C/C++, CSS/SCSS, HTML, Markdown, JSON, YAML, SQL, Shell
- Commands: `butter.switchTheme`, `butter.toggleCompanion`, `butter.companionMood`
- Configuration schema: `butter.companion.enabled`, `butter.companion.activityTimeout`, `butter.companion.morningGreeting`, `butter.companion.showMessages`
- TypeScript source: `src/extension.ts`, `src/companion.ts`, `src/statusBar.ts`
- `tsconfig.json`, `.vscodeignore`, `.gitignore`
- Full documentation in `docs/`

### Changed
- Complete palette redesign around warm golden amber — primary bg `#1e1b12`, primary accent `#c9a227`
- Rebuilt all three theme JSONs from scratch with full token coverage
- `package.json` rewritten with complete metadata, scripts, and devDependencies
- `README.md` rewritten
- Extension now has a `main` entry point and companion feature

### Removed
- Sample code files: hello.c, cat.py, recursion.py, Power_of_Two.cpp, bubblesort.cpp, Lab1.sql
- vsc-extension-quickstart.md boilerplate
- Original DarkButter-color-theme.json (superseded by butter-dark.json)

---

## [0.0.8] — 2021

- Initial dark theme release
- Single JSON theme file adapted from FireFly Pro
- Basic workbench and syntax coverage
