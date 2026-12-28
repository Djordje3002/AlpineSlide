# Alpine Slide

[Play Alpine Slide on GitHub Pages](https://djordje3002.github.io/AlpineSlide/)

Pick a red 1989 BMW M3 (E30) or a blue 1993 BMW M5 (E34) and drive a closed street circuit through a snow-covered village. Watch for the reindeer overhead. Each car has its own steering response, grip and engine sound.

## Street tour

The clock counts up. Take a relaxed lap or beat your fastest time while drifting the required number of distinct bends. Cross streets are closed for the event. Use the map, chevrons and turn prompts to plan a line.

| Route | Distance | Drifts to qualify |
| --- | ---: | ---: |
| Old Town | 1.27 km | 1 |
| Lake District | 1.65 km | 3 |
| North Pass | 2.08 km | 5 |

Brake on the approach and steer into the bend. A brief handbrake tap loosens the rear wheels. Feed in the throttle to extend the slide, then ease off and straighten the wheel on exit. A sustained slide in a fresh bend earns a 250-point bonus. Impacts interrupt the multiplier. Use **F** or the reset arrow to return to the road with a two-second penalty.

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

## Run locally

Open `index.html` in a WebGL 2 browser. The compiled game, font and styles are included and work offline. The garage arrows select a challenge and car independently.

To work on the source, use Node.js 22.12+ and run `npm install`, `npm test`, then `npm run build`. The build writes `alpine.js`. Commit that file alongside source changes for the static Pages deployment.

The tests run all three circuits and five practice challenges with both cars and check grip, handbrake response, recovery, collision penalties and non-scoring inputs. Physics and scoring use a fixed 120 Hz timestep. The vehicles, shopfronts, snow, trees and animals are drawn procedurally. Engine and tyre sounds use Web Audio.

Three.js is distributed under the [MIT license](vendor/THREE-LICENSE.txt) and Manrope under the [SIL Open Font License](vendor/MANROPE-LICENSE.txt). This is an independent fan project. BMW names and marks belong to their respective owners.
