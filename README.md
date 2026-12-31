# Alpine Slide

[Play Alpine Slide in your browser](https://djordje3002.github.io/AlpineSlide/?v=7.1)

The garage opens with a silver **1990 Mercedes-Benz 190 E 2.5-16 Evolution II**. Choose the **1989 BMW M3 (E30)** or **1993 BMW M5 (E34)** with the car arrows. Each car has its own steering response, grip, engine and exhaust sound. Choose a paint swatch for each car and switch between Dusk, Aurora and Dawn.

[Download this edition](https://github.com/Djordje3002/AlpineSlide/archive/refs/heads/main.zip), extract it and open `index.html` in a browser with WebGL 2. The game works offline. Your records and preferences stay in the browser, separately for each site or local file.

## Look around

Drag horizontally for a full 360° orbit or vertically to tilt the camera. Scroll or pinch to zoom. Double-click or press **V** to recenter. Tap **360°** in the garage to spin the view automatically. While driving, the camera eases back behind the moving car when you let go. **C** or the camera button cycles through Chase, Cockpit, Close, Wide and Overhead. Press **B** to jump between Cockpit and Chase. The wheel, speedometer, tachometer, throttle and drift gauges respond to the drive. The rear-view mirror runs on wide screens (700 px or more in landscape) on Auto and High. The camera lifts above the street for the last 31 m before the bay.

## Race your ghost

Set a new fastest qualifying time and the next run on that street shows a cyan copy of your car, a cyan marker on the map and a time difference at each gate. Negative means you are ahead. The ghost cannot collide with you. Toggle it in Help or Pause. The trace stays in this browser and needs local storage. Runs over ten minutes retain their time only.

Watch the angle meter as a gate approaches. Amber marks the moment to tap Drift. Green means your current speed, angle and position are on target for a perfect crossing. The actual crossing decides the score. Fireworks appear over the village at dusk and under the aurora, except with reduced motion enabled.

Open the garage camera, press **H** during a drive or choose **Photo & replay** from Pause or the results. Scrub through up to 12 seconds of driving, play at 1×, 0.5× or 0.25× speed and orbit the car as it slides. Change the exposure and try Original, Amber, Glacier or Mono. **Save** downloads the frame as a PNG without the controls. Close the camera to return to the garage, pause menu or results. Replay is silent and starts fresh on a reset.

## Free ride

Choose any street circuit for unlimited laps without traffic, drift gates or parking requirements. Choose Village square for untimed practice. Pause to check distance and longest slide. Free ride scores are saved separately from street and challenge records.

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

Press **G** to try a missed gate again. **F** resets the car on the road or returns you to the parking approach. Both actions cost two seconds. Existing street and practice records carry over on the same site.

## Practice and controls

Hold the gas and steer left or right. Tap the handbrake to tighten the arc. Release the throttle to straighten out. The timer starts when you drive.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or ↑ | Gas |
| Brake, then reverse | S or ↓ | Brake |
| Steer | A / D or ← / → | Left / right |
| Handbrake | Space | Drift |
| Pause | Esc or P | Pause icon |
| Restart | R | Pause → Retry |
| Camera view | C | Video camera |
| Orbit | Drag or Q / E in the garage and photo mode | Drag |
| Center view | V or double-click | Center icon in photo mode |
| Photo & replay | H | Camera in garage or Pause → Photo & replay |
| Garage car | A / D | Car arrows |
| Garage event | ← / → | Event arrows |
| Garage lighting | L | Lighting button |
| Spin in garage or photo mode | T | 360° or rotate icon |

On a standard gamepad, use the left stick to steer, the right stick to look around, RT for gas, LT for brake and A or X to drift. Y cycles the camera and Start pauses. In the garage use the bumpers for cars, D-pad left or right for events and A to start. Browser support for gamepads varies.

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

All three cars have reflective paint, layered glass, glowing rear lenses and cold exhaust. The sun, moon, cloud layers and snowy ridges change with the lighting preset. Watch for moving cable cars at North Pass and lighthouse reflections at Lake District. Soft light from shopfronts and decorated bridges falls across the icy streets. A low-resolution mirrored camera draws passing vehicles and drift gates on the road. Use **Graphics** under Help or Pause to switch profiles. Auto reduces resolution under sustained load. High increases the pixel budget and doubles the resolution of each reflection axis. Eco skips the extra camera and limits the pixel budget to 1.1 megapixels. The browser’s reduced motion preference disables peripheral speed blur.

## Run locally

Open `index.html` in a WebGL 2 browser. The compiled game, font and styles are included and work offline. The garage arrows select a challenge and car independently.

To work on the source, use Node.js 22.12+ and run `npm install`, `npm test`, then `npm run build`. The build writes `alpine.js`. Commit that file alongside source changes for the static Pages deployment.

The tests run all three circuits and five practice challenges with all three cars and check grip, handbrake response, recovery, collision penalties and non-scoring inputs. Physics and scoring use a fixed 120 Hz timestep. The vehicles, shopfronts, snow, trees and animals are drawn procedurally. Engine and tyre sounds use Web Audio.

Three.js is distributed under the [MIT license](vendor/THREE-LICENSE.txt) and Manrope under the [SIL Open Font License](vendor/MANROPE-LICENSE.txt). This is an independent fan project. Mercedes-Benz and BMW names and marks belong to their respective owners.
