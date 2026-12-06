# 🧈 Butter Bear

> 12 warm golden themes + a pixel bear cub that lives in your sidebar, grows up as you code, keeps you healthy, and tells you when Claude Code needs you.

![Butter Bear playing in the sidebar](docs/img/bear.gif)

---

## Themes

All 12 variants share **amber keywords** as the brand anchor: warm, readable, Darcula-calibrated. Every theme keeps comments at **≥ 4.5:1 contrast**.

![All 12 Butter themes](docs/img/themes-grid.png)

| Theme | Vibe | Best For |
|-------|------|----------|
| **Butter Dark** | Deep warm amber | All-day default |
| **Butter Light** | Warm cream | Bright environments |
| **Butter Soft** | Desaturated amber | 2am sessions |
| **Butter Midnight** | Navy + amber | Serious late-night |
| **Butter Mocha** | Espresso brown | Coffee shop aesthetic |
| **Butter Storm** | Steel blue + amber | Tokyo Night fans |
| **Butter Rose** | Warm rose + amber | Designers, Catppuccin fans |
| **Butter Forest** | Deep green + amber | Nature lovers |
| **Butter AMOLED** | Pure black + amber | OLED battery savings |
| **Butter HC** | Max contrast | Accessibility (WCAG AAA) |
| **Butter One** 🆕 | One Dark Pro's slate + golden keywords | One Dark Pro fans |
| **Butter Bearded** 🆕 | Bearded's deep navy, neon accents + honey | Bearded Theme fans |

<details><summary>See every theme up close</summary>

| | |
|---|---|
| ![Butter Dark](docs/img/themes/butter-dark.png) | ![Butter Light](docs/img/themes/butter-light.png) |
| ![Butter Soft](docs/img/themes/butter-soft.png) | ![Butter Midnight](docs/img/themes/butter-midnight.png) |
| ![Butter Mocha](docs/img/themes/butter-mocha.png) | ![Butter Storm](docs/img/themes/butter-storm.png) |
| ![Butter Rose](docs/img/themes/butter-rose.png) | ![Butter Forest](docs/img/themes/butter-forest.png) |
| ![Butter AMOLED](docs/img/themes/butter-amoled.png) | ![Butter HC](docs/img/themes/butter-hc.png) |
| ![Butter One](docs/img/themes/butter-one.png) | ![Butter Bearded](docs/img/themes/butter-bearded.png) |

</details>

Switch themes anytime: `Ctrl+Shift+P` → **Switch Butter Theme**

---

## The Pixel Bear 🐻

New here? **Help → Welcome → Meet Butter Bear** walks you through everything in a minute.

A tiny pixel-art bear lives in the **Explorer sidebar** (drag the *Butter Bear* view into the bottom panel if you prefer). It's drawn in code, pixel by pixel, so it stays crisp at any zoom.

![Bear moods: cub to adult, sleeping, celebrating, Claude needs you, eating, friends](docs/img/bear-moods.png)

### It grows up 🐣 → 🐻

Your bear starts as a **~20 px newborn cub** (big head, tiny body) and grows smoothly into a **~30 px adult** as it earns XP. Both heights are yours to tweak: `butter.pet.cubHeight` and `butter.pet.adultHeight`.

### Play with it

- **Pet it**: click, or rub the cursor over it → hearts.
- **Pick it up**: drag and drop it; it tumbles down and lands.
- **Ball**: click the ground or ⚽ **Play**; it chases and pushes the ball.
- **Feed it** 🍯: spend honey for XP (3× when starving).
- **Hats** 🎩: beanie, bow, flower, santa, party, cap, top hat, wizard, crown (unlock by growth stage).
- **Coats**: honey, cocoa, polar, grizzly, panda.
- **Friends**: up to two extra bears (`butter.pet.friends`) that wander, play and greet each other.
- Optional cute procedural sounds (`butter.pet.sounds`).

### It reacts to your work

- Taps its paws while you type, and **sweats** when you type really fast.
- Celebrates clean saves and passing terminal commands; worries about errors and failed commands.
- Sleeps when you're away, then gives you a **welcome-back recap** (including what Claude did meanwhile).
- Sleepy at night, daily coding **streak** 🔥.

### It looks after you

- **Focus sessions** ⏱ (25 + 5 min, status-bar countdown, +30 XP). The bear stays calm and quiet while you focus.
- **Water & stretch breaks** after each hour of *active* coding (`butter.pet.reminderMinutes`), with rotating stretch tips.
  - A **status bar nudge** (`💧 Water?` / `🙆 Stretch?`) stays until you answer: **done**, **snooze 15 min** or **skip**.
  - If the bear is off screen, the reminder comes as a notification instead, so it's never lost (`butter.pet.reminderStyle`).
  - **Taking a break feeds your bear**: +5 XP and 🍯 each time.
  - Only the window you're using reminds you, never every open window. **Pause reminders for 1 hour** anytime.
- **Water log** 💧: tap the button each glass; daily goal on the HUD (`butter.pet.waterGoal`).
- **Today** stats in *Bear Stats*: saves, errors fixed, typing minutes, focus sessions, Claude tasks, water, stretches, breaks skipped.
- Your bear's progress **follows you across machines** with Settings Sync.

### Claude Code buddy 🤖

Run **Butter: Connect Claude Code to the Bear** once. The bear then shows what Claude is doing in any terminal:

| Claude | Bear |
|--------|------|
| Thinking / reading code | Thought bubbles |
| Editing files / running commands | Busy bubble with what it's doing |
| Finished | Celebrates, +10 XP |
| **Needs your OK** | Jumps and waves. **Click the bear** to jump to Claude's terminal |
| Failed (rate limit, overload…) | Worried, tells you why |

The **status bar** shows Claude too: a spinner while it works, **amber "Claude needs you"** when it's waiting (click to jump to its terminal). If VS Code isn't focused for 30 s while Claude waits, you also get a notification.

How it works, safely:
- Adds small hooks to `~/.claude/settings.json` that send hook events to `127.0.0.1` only. A backup (`settings.json.butter-backup`) is written first, your own hooks are kept, and a file it can't understand is never touched.
- Requests from web pages are refused. The bear never approves anything for you.
- **Butter: Disconnect Claude Code** removes exactly its own hooks.

---

## The Status Bar Bear

Butter Bear lives in your status bar and reacts to what you're doing:

| State | Trigger |
|-------|---------|
| 🌅 Morning | First open of the day |
| ⌨️ Coding | Typing |
| 🤔 Thinking | 12s pause |
| 💤 Resting | Extended idle |
| ✨ Celebrating | Clean save (zero errors) |
| 🍯 Hungry | Hunger drops below 30 |
| 😭 Starving | Hunger drops below 10 |
| 🎉 Level Up | XP threshold hit |

### Growth & Prestige

Five stages — then **prestige**. Reset to Cub, keep the stars. Repeat.

```
🐣 Newborn Cub  (0 XP)
🐻 Tiny Cub     (200 XP)
🧸 Young Bear   (700 XP)
🐻‍❄️ Adult Bear  (1700 XP)
👑 Legend Bear  (3700 XP)  ← PRESTIGE here (+5000 XP)
       ↓
🌟🐣 Cub again — with a star
       ↓
🌟👑 Legend again → 🌟🌟🐣 → ... → 🌟🌟🌟👑
```

**Earn XP:** typing · saving · fixing errors
**Earn honey 🍯:** 50 keystrokes = 1 · save = 1 · error fixed = 2
**Spend honey** to feed the bear → XP bonus (3× when starving)

### Commands

| Command | What it does |
|---------|-------------|
| `Butter: Feed the Bear 🍯` | Spend honey for XP |
| `Butter: Bear Stats` | Full stats + today's numbers |
| `Butter: Switch Butter Theme` | Pick from all 12 themes |
| `Butter: Toggle Butter Bear` | Hide/show the status bar bear |
| `Butter: Show Pixel Bear` | Reveal the pixel bear view |
| `Butter: Hide / Show Pixel Bear` | `Ctrl+Alt+B` |
| `Butter: Start / Stop Focus Session` | 25-min focus + 5-min break |
| `Butter: I Drank Water 💧` | Log a glass of water |
| `Butter: Stretch Now` | Stretch with the bear |
| `Butter: Answer Break Reminder` | Done / snooze / skip the waiting reminder |
| `Butter: Pause Break Reminders for 1 Hour` | Quiet time |
| `Butter: Go to Claude Code Terminal` | Jump to the session that needs you |
| `Butter: Choose Bear Hat` | Dress up (hats unlock by stage) |
| `Butter: Rename Bear` | Give your bear a name |
| `Butter: Connect Claude Code to the Bear` | Bear reacts to Claude Code |
| `Butter: Disconnect Claude Code` | Remove the bear's hooks |

### Settings

```jsonc
{
  "butter.companion.enabled": true,
  "butter.companion.morningGreeting": true,
  "butter.companion.showMessages": true,
  "butter.companion.activityTimeout": 30000,

  "butter.pet.enabled": true,
  "butter.pet.name": "Butter",
  "butter.pet.coat": "honey",          // honey | cocoa | polar | grizzly | panda
  "butter.pet.cubHeight": 20,          // px as a newborn cub (14–64)
  "butter.pet.adultHeight": 30,        // px fully grown (14–64)
  "butter.pet.friends": 0,             // 0–2 extra bears
  "butter.pet.friendNames": [],
  "butter.pet.wander": true,
  "butter.pet.sounds": false,
  "butter.pet.waterGoal": 8,           // glasses a day, 0 = hide
  "butter.pet.reminderMinutes": 60,    // 0 = off
  "butter.pet.reminderStyle": "auto",  // auto | bubble | notification
  "butter.pet.terminalReactions": true,

  "butter.focus.minutes": 25,
  "butter.focus.breakMinutes": 5,
  "butter.focus.calm": true,           // quiet bear during focus

  "butter.claude.enabled": true,
  "butter.claude.port": 47824,
  "butter.claude.notify": true,
  "butter.claude.statusBar": true
}
```

---

## Design Philosophy

> "Does this hurt after four hours?"

Every Butter theme follows four principles from JetBrains' Darcula:

1. **Never pure black** — warm-tinted medium-dark backgrounds reduce eye strain
2. **Never pure white text** — cream/muted foreground (~5.5:1 contrast) is the sweet spot
3. **Functionally distinct syntax** — each token type has its own color family
4. **Muted base, vivid accents** — amber pops without neon glare

**Readable comments:** every theme keeps comments at **≥ 4.5:1 contrast** (WCAG AA for body text) while staying clearly quieter than code (~12:1).

*Exceptions: AMOLED uses pure black intentionally (battery savings on OLED). HC uses maximum contrast intentionally (WCAG AAA accessibility).*

---

## Install

Search **"Butter Bear"** in the VS Code Extensions panel, or:

```bash
code --install-extension butterdev.butter-bear
```

---

MIT License · Made with 🧈
