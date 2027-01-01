# Splash Curling 🦆💦

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![rank](https://make.fun/badge/best-curling-game-20261228-2125/melodytattoo/splash-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![reward](https://make.fun/badge/best-curling-game-20261228-2125/melodytattoo/splash-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete, original cute water-themed curling game — you are a duck, the CPU is a whale, and the house is a life ring in a pool. in a single static file. Open `game/index.html`
in any desktop browser — no network, no build step, no dependencies.

## How to play
You (red) alternate stones with the CPU (blue): 4 stones each per end,
3 ends per match.

- **↑ / ↓** — aim angle
- **← / →** — power
- **A / D** — curl spin (the stone bends more as it slows, like real ice)
- **SPACE** — throw
- Or **drag back from the stone** with the mouse and release.

The dotted line previews the slide, including curl. Stones collide with
elastic physics — knock the CPU's stones out of the house, or guard your own.

## Scoring
After all 8 stones, the team with the stone closest to the button scores
one point for every stone nearer the centre than the opponent's best.
Highest total after 3 ends wins. **Restart match** starts over any time.

## Tech
One HTML file, inline CSS/JS, canvas rendering, requestAnimationFrame
physics (ice friction, spin curl, equal-mass collisions). Works offline
from `file://`. Screenshots in `screenshots/`.

Sound effects are synthesized live with WebAudio (no audio files): splash
on throw, sliding water that follows stone speed, collision thump, scoring
chime, duck quack / whale spray, button clicks and a victory melody.
Press `M` or the 🔊 button to mute.
