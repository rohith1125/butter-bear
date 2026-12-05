# 🧈 Butter Bear

> 10 warm golden themes + a pixel bear that lives in your sidebar. Pet it. Feed it. Watch it grow. Prestige.

---

## Themes

All 10 variants share **amber keywords** as the brand anchor — warm, readable, Darcula-calibrated.

| Theme | Vibe | Best For |
|-------|------|----------|
| **Butter Dark** | Deep warm amber | All-day default |
| **Butter Light** | Warm cream | Bright environments |
| **Butter Soft** | Desaturated amber | 2am sessions |
| **Butter Midnight** | Navy + amber | Serious late-night |
| **Butter Mocha** | Espresso brown | Coffee shop aesthetic |
| **Butter Storm** | Steel blue + amber | Tokyo Night fans 🔥 |
| **Butter Rose** | Warm rose + amber | Designers, Catppuccin fans 🔥 |
| **Butter Forest** | Deep green + amber | Nature lovers |
| **Butter AMOLED** | Pure black + amber | OLED battery savings 🔥 |
| **Butter HC** | Max contrast | Accessibility (WCAG AAA) |

Switch themes anytime: `Ctrl+Shift+P` → **Switch Butter Theme**

---

## The Pixel Bear 🐻 (new in 3.1)

A tiny pixel-art bear lives in the **Explorer sidebar** (drag the *Butter Bear* view into the bottom panel if you prefer). It's drawn in code, pixel by pixel, so it stays crisp at any zoom.

![Pixel bear in different coats, hats and moods](docs/img/pixel-bear.png)

| It… | When |
|-----|------|
| Wanders, blinks, sits | You're idle |
| Taps its paws | You're typing |
| Curls up and snoozes 💤 | You've been away a while |
| Jumps with sparkles ✨ | Clean save, long terminal command passes |
| Looks worried (with a tear) | Save with errors, terminal command fails |
| Eats a honey pot 🍯 | You feed it |
| Hearts ♥ | You click (pet) it. Double-click to make it hop |
| Chases the ball ⚽ | Click anywhere on the ground, or hit **Play** |
| Stretches / sips water 💧 | Gentle health reminder every hour of active coding |
| Waves "welcome back" | You return after 10+ minutes away |
| Cheers your 🔥 streak | First code of each day in a row |

**Focus sessions** — hit **⏱ Focus** for a 25-minute session (status bar countdown included). When it ends the bear stretches with you, you earn +30 XP and +2 🍯, then a 5-minute break.

**Hats** unlock as the bear grows: beanie → party hat & bow (Tiny Cub) → chef (Young Bear) → wizard (Adult) → crown (Legend). After your first prestige, all hats stay unlocked. Prestige stars twinkle above the hat.

**Coats:** honey, cocoa, polar, grizzly. **Sizes:** small / medium / large.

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
| `Butter: Bear Stats` | Full stats modal |
| `Butter: Switch Butter Theme` | Pick from all 10 themes |
| `Butter: Toggle Butter Bear` | Hide/show the status bar bear |
| `Butter: Show Pixel Bear` | Reveal the pixel bear view |
| `Butter: Start / Stop Focus Session` | 25-min focus + 5-min break |
| `Butter: Choose Bear Hat` | Dress up (hats unlock by stage) |
| `Butter: Rename Bear` | Give your bear a name |

### Settings

```json
{
  "butter.companion.enabled": true,
  "butter.companion.morningGreeting": true,
  "butter.companion.showMessages": true,
  "butter.companion.activityTimeout": 30000,

  "butter.pet.enabled": true,
  "butter.pet.name": "Butter",
  "butter.pet.coat": "honey",          // honey | cocoa | polar | grizzly
  "butter.pet.size": "medium",         // small | medium | large
  "butter.pet.wander": true,
  "butter.pet.reminderMinutes": 60,    // 0 = off
  "butter.pet.terminalReactions": true,
  "butter.focus.minutes": 25,
  "butter.focus.breakMinutes": 5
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
