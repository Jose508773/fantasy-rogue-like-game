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
- Each level offers a choice of gear. Upgrade six weapons and six relics through five ranks each. The Armory shows the first and final ranks. You get three rerolls per run.
- Follow the chest compass to the four caches along the roads out of the courtyard. Crowned wardens also drop chests. Each chest gives an extra upgrade without spending experience.
- When all gear reaches rank five, new levels and chests heal you. In Endless Night, a stronger king returns 90 seconds after each victory.

## Development

The game uses Canvas 2D, Web Audio and classic JavaScript. No build process or external libraries are required.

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
| [actors.png](assets/actors.png) | 6 × 9 at 64 × 64 px | Knight idle, run and slash, then skeleton, bat, shade, brute, mage and king. Feet anchored at (32, 60). |
| [effects.png](assets/effects.png) | 8 × 8 at 96 × 96 px | Sword arc, blast, magic hit, mist, lightning, level-up, smoke and blood. Lightning lands at (48, 76). Other effects use the center. |
| [icons.png](assets/icons.png) | 20 × 1 at 24 × 24 px | Equipment, treasure, crystals and interface symbols. |

The title illustration was created with OpenAI image generation and the original instrumental score with Sound. The gameplay preview was captured from the game.
