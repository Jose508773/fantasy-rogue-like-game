# Duskspire

Fight your way through a moonlit graveyard as a knight with a cursed blade. Gather crystals, assemble a build, and face the Spire King at **05:00**. Survive his charge and shatter his crown to win, or keep fighting in Endless Night.

![The knight unleashes Duskblade against the night swarm](assets/gameplay.png)

## Play

Download the repository with **Code → Download ZIP**, extract the folder and open **index.html** in a modern browser. The game runs offline with the included assets. It saves the best survival time and mute setting locally when browser storage is available.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag anywhere on the field |
| Dash | Space | Press Dash |
| Choose an upgrade | 1, 2, 3 or arrows and Enter | Select a card |
| Reroll upgrades | R | Select Reroll |
| Pause or resume | Esc or P | Press pause or Resume |
| Sound | M | Speaker button |
| Fullscreen | F | Expand button where supported |

Weapons attack automatically. Dash in your direction of travel to slip through enemies and incoming shots. When you stop, the knight remembers your last direction.

## Build a loadout

- Blue, green and purple crystals grant 1, 3 and 7 experience. A glowing magnet gathers loose crystals and potions heal 25 HP.
- Upgrade ten weapons and six relics through five ranks each. Choose gear on level-up or find one of the four gold road chests for a free choice. You have three rerolls per run.
- Defeat a crowned warden, the Grave Lich or the Spire King to earn a red **boss chest**. Each grants exactly one random upgrade to gear you already own. Follow the chest compass to collect your reward. Open the King's chest on the victory screen.
- Watch for pouncing dire wolves, flanking venom spiders, volley-firing void eyes and armored thorn golems. The Grave Lich summons skeletons and fires rings of magic at 01:30 and 03:30. The Spire King arrives at 05:00 and returns every 90 seconds after each victory in Endless Night.

## Weapon evolutions

Reach **rank five** with a weapon and carry its partner relic at **any rank**. Your next boss chest evolves one randomly chosen ready weapon. You keep the relic and its benefits. Check the Armory from the pause menu to see your progress.

| Weapon | Relic | Evolution | New attack |
| --- | --- | --- | --- |
| Duskblade | Bloodstone | Blood cleaver | A full-circle slash restores health on kills |
| Frost lance | Sands of time | Winter crown | Three lances burst into ice novas |
| Cinder orb | Iron fist | Hellstorm | A spread of three explosive meteors |
| Soul reaper | Wind boots | Death halo | Two rings of scythes counter-rotate |
| Storm call | Lodestar | Skybreaker | Lightning arcs to additional foes |
| Blight mist | Thorn plate | Plague bloom | A lingering field pulses three more times |
| Briar bow | Thorn plate | Thorn volley | Seven piercing arrows slow enemies |
| Rune axe | Iron fist | Titan maul | Twin impacts trigger aftershocks |
| Moon disc | Lodestar | Eclipse | A pair of returning discs detonate |
| Sun bell | Sands of time | Dawn choir | Three expanding holy waves repel enemies |

If no pair is ready, the chest adds one rank to a random owned item below rank five. If every equipped item is maxed, it adds 15% mastery damage to a random owned weapon. Regular level-ups and road chests heal you once all 16 items reach rank five.

## Development

The game uses Canvas 2D, Web Audio and classic JavaScript. No build process or external libraries are required.

For a portable copy, run `python tools/build.py`. This creates `Duskspire.html` with all sprites, scripts and audio embedded. Rebuild it after editing the game.

| File | Contents |
| --- | --- |
| [js/run.js](js/run.js) | Combat, enemy waves, gear, drops and progression |
| [js/world.js](js/world.js) | Seeded terrain, landmarks, scenery sprites and animated flames |
| [js/render.js](js/render.js) | Camera, sprite animation, particles and HUD |
| [js/art.js](js/art.js) and [js/menus.js](js/menus.js) | Pixel type, title lettering, frames and menus |
| [js/game.js](js/game.js) and [js/audio.js](js/audio.js) | Input, fixed-step loop, music and synthesized effects |

### Sprite sheets

[Character models](tools/actors.py) are assembled from pixel-art parts with animated poses. [Effects and icons](tools/effects.py) use their own drawing routines. Run the following from the repository root to rebuild the three sheets with Python 3 and run the simulation tests with Node.js 20 or later.

```sh
python tools/actors.py
python tools/effects.py
node --test tests/run.test.js
```

| Sheet | Grid | Contents |
| --- | --- | --- |
| [actors.png](assets/actors.png) | 6 × 14 at 64 × 64 px | Knight idle, run and slash, skeleton, bat, shade, brute, mage, king, wolf, spider, eye, golem and lich. Feet anchored at (32, 60). |
| [effects.png](assets/effects.png) | 8 × 11 at 96 × 96 px | Sword arc, blast, magic hit, mist, lightning, level-up, smoke, blood, holy wave, axe slam and ice nova. Lightning lands at (48, 76). Other effects use the center. |
| [icons.png](assets/icons.png) | 35 × 1 at 24 × 24 px | Equipment, treasure, crystals, interface symbols, evolutions and the boss chest. |

The title illustration was created with OpenAI image generation and the original instrumental score with Sound. The gameplay preview was captured from the game.
