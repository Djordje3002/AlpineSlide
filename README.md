# Alpine Slide

[Play Alpine Slide on GitHub Pages](https://djordje3002.github.io/AlpineSlide/?v=5)

Pick a red 1989 BMW M3 (E30) or a blue 1993 BMW M5 (E34) and drive a closed street circuit through a snow-covered village. Watch for the reindeer overhead. Each car has its own steering response, grip and engine sound.

## Street tour

Drive the straights, drift through the gold gates and park in the blue bay. The clock counts up, so you can take your time learning each route. Cross streets are closed for the event. Use the map, chevrons and brake prompts to plan your line.

| Route | Distance | Bends | Gates to qualify |
| --- | ---: | ---: | ---: |
| Old Town | 1.68 km | 13 | 1 of 4 |
| Lake District | 2.16 km | 17 | 2 of 5 |
| North Pass | 2.48 km | 20 | 3 of 6 |

Each circuit opens on a 64 m river bridge. Look for the red arch in Old Town, the suspension towers at Lake District and the timber trusses on North Pass. More than 70% of each road follows a curve. The navigation cue changes before you leave the current bend so you can set up the next one.

Keep right for oncoming taxis, vans and cars carrying Christmas trees. Drivers move toward the shoulder at drift gates and when you slide wide. A collision costs speed and breaks your streak.

Brake before the bend. Steer into the turn and tap **Space** or **Drift** to loosen the rear wheels. Ease back onto the throttle to hold the slide. Countersteer to straighten up.

- **Clean gate** earns 600 points. Slide with the bend at 10° or more and at least 29 km/h. Fit the whole car between the poles without contact.
- **Perfect gate** earns 1,500 points. Cross within 1.65 m of the center at 18–49° and at least 40 km/h.
- **Consecutive gates** add 250 points per step up to a 750-point bonus.
- **Parking** earns up to 1,500 points for accuracy. Align the whole car inside the blue bay and stay stopped for just under a second. Slide into the approach and settle quickly for another 1,500 points.

Press **G** to try a missed gate again. **F** resets the car on the road or returns you to the parking approach. Both actions cost two seconds. The redesigned streets use new lap and score records. Previous street records remain in browser storage and practice records carry over.

## Practice

Hold the gas and steer left or right. Tap the handbrake to tighten the arc. Release the throttle to straighten out. The timer starts when you drive.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or ↑ | Gas |
| Brake, then reverse | S or ↓ | Brake |
| Steer | A / D or ← / → | Left / right |
| Handbrake | Space | Drift |
| Pause | Esc or P | Pause icon |
| Restart | R | Pause → Retry |

## Five practice challenges

| Challenge | Clock | Objective |
| --- | ---: | --- |
| First frost | 35 s | Score 1,500 drift points |
| Long slide | 40 s | Hold a 7-second drift |
| Switchback | 50 s | Complete five alternating slides of at least one second each |
| Gold rush | 55 s | Accumulate 10 seconds of drifting between the gold lines |
| Midnight run | 60 s | Score 12,500 drift points |

Long slides build a multiplier up to 4×. Impacts cost the chain, while points already earned stay on the board. After clearing a goal, keep drifting for a personal best. Challenge records and preferences stay in this browser.

## Winter lighting

Both cars have reflective paint, layered glass, glowing rear lenses and cold exhaust. Soft light from shopfronts and decorated bridges falls across the icy streets. A low-resolution mirrored camera draws passing vehicles and drift gates on the road. The game automatically reduces rendering resolution under sustained load and skips that extra camera at the lowest setting. The browser’s reduced motion preference disables peripheral speed blur.

## Run locally

Open `index.html` in a WebGL 2 browser. The compiled game, font and styles are included and work offline. The garage arrows select a challenge and car independently.

To work on the source, use Node.js 22.12+ and run `npm install`, `npm test`, then `npm run build`. The build writes `alpine.js`. Commit that file alongside source changes for the static Pages deployment.

The tests run all three circuits and five practice challenges with both cars and check grip, handbrake response, recovery, collision penalties and non-scoring inputs. Physics and scoring use a fixed 120 Hz timestep. The vehicles, shopfronts, snow, trees and animals are drawn procedurally. Engine and tyre sounds use Web Audio.

Three.js is distributed under the [MIT license](vendor/THREE-LICENSE.txt) and Manrope under the [SIL Open Font License](vendor/MANROPE-LICENSE.txt). This is an independent fan project. BMW names and marks belong to their respective owners.
