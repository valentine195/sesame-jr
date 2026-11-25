# Sesame Jr. firmware

The sketch includes the OLED faces derived from Sesame firmware commit `bb87021`. The current source follows the assembled robot's LOLIN S2 Mini sketch (I²C SDA 34, SCL 36, OLED address 0x3C). Check those pins against your wiring before flashing.

Open `sesame-jr-firmware/sesame-jr-firmware.ino` in Arduino IDE with the LOLIN S2 Mini board selected. Required libraries are ESP32Servo, Adafruit GFX and Adafruit SSD1306; dependencies are already installed on this Mac. This version was compiled with ESP32 core 3.3.13.

Changes:
- Revised Happy, Surprised, Love, Sleepy, Excited, Confused and Thinking artwork.
- Sad and Angry retained byte-for-byte.
- Separate Asleep face with three frames at 2 fps; existing `rest` imagery remains unchanged.
- `/api/status` advertises the ten supported faces. The application refuses Asleep on older firmware that lacks this advertisement.

The face options remain parameters of `face.set`; there are now 24 editor block types (including the nine added motor actions) and the additive choice remains in schema version 1. A previous app version cannot read a saved program containing Asleep.

Artwork source: `../design/faces/faces.px.js`. Build it with the pxl skill, then run `python3 scripts/export-faces.py` from the project root to export OLED byte arrays, identical browser paths, and the review sheet. The exporter asserts that Sad and Angry remain unchanged. `npm test` verifies every browser path against its firmware bitmap.

Flashing restarts the board. No home network credentials ship in this sketch. Reconnect through Sesame-Controller after flashing. Firmware startup attaches servo outputs, so disconnect servo power during the firmware update.

## Program motion bench test

The firmware advertises motion protocol 1. It accepts the existing forward/backward walks, left/right turns, and Stand Up, Lie Down, Wave, Dance, Bow, Shake, Swim, Point, Push-up, Cute, Freaky, Worm, Shrug, Play Dead and Crab routines. It reports outcomes by command ID after the routine unwinds. Completion describes the firmware routine, not a measured body pose. Firmware deadlines stop new servo writes. Cancellation leaves the last commanded positions in place and does not start a Stand animation.

1. Flash the complete sketch with motor power disconnected. Rejoin the robot to the trusted LAN and confirm `/api/status` advertises `motionProtocol: 1`.
2. For a bench session, start the local app with `SESAME_ENABLE_MOTION=1`. Set `SESAME_ROBOT_HOST` if the robot does not resolve as `sesame-robot.local`.
3. Support the robot so it cannot fall, keep the motor power cutoff accessible, and use **Play**. Start with Stand Up, one short walk or turn, and one action. Check Stop partway through both a walk and a finite action. Verify a lost connection cannot leave the robot issuing new servo targets past the firmware deadline before enabling regular use.

Leave motion opt-in off on any publicly reachable installation. The existing firmware controller is intended for a trusted LAN. Sideways Move Left and Move Right remain simulator-only until a lateral gait is implemented and calibrated.
