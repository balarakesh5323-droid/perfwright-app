<div align="center">

<img src="assets/icon.svg" width="96" alt="">

# Perfwright

### Run your circuit before you solder it.

**Type what you want to build. Get a wired board, run your real Arduino or Python code on it, then solder it one joint at a time.**

[![Open in your browser](https://img.shields.io/badge/Open_in_your_browser-e3b341?style=for-the-badge)](https://cvcvka5.github.io/perfwright-app/)
[![Download](https://img.shields.io/badge/Download-Windows_·_macOS_·_Linux-2d3748?style=for-the-badge)](https://github.com/cvcvka5/perfwright-app/releases/latest)

[![Release](https://img.shields.io/github/v/release/cvcvka5/perfwright-app)](https://github.com/cvcvka5/perfwright-app/releases/latest)
[![CI](https://github.com/cvcvka5/perfwright-app/actions/workflows/ci.yml/badge.svg)](https://github.com/cvcvka5/perfwright-app/actions/workflows/ci.yml)
[![Licence](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)

![A sentence becomes a wired board, and the Arduino sketch blinks its LEDs](docs/images/demo.gif)

<img src="docs/images/stats.svg" alt="554 parts, 517 simulated, 435 with a sourced body size, 3 board types">

Free · No account · Works offline · Your projects are not uploaded anywhere

[Game changers](#the-game-changers) · [Every feature](#every-feature) · [Install](#install) · [First board](docs/getting-started.md) · [Tutorials](docs/tutorials.md) · [FAQ](docs/faq.md) · [User guide](docs/user-guide.md) · [Discussions](https://github.com/cvcvka5/perfwright-app/discussions)

</div>

---

For anyone who builds on perfboard, stripboard or breadboard and is tired of finding the mistake after soldering it in.

## Try it in a minute

1. Open the [web app](https://cvcvka5.github.io/perfwright-app/).
2. Type `555 blinker 2 Hz` in the box at the top and press **Make**.
3. Choose **Simulate** and watch the LED blink. Choose **Build** to solder it.

No sentence in mind? Pick one of 28 ready-made circuits, from a voltage divider to ESP32 sensors.

## The game changers

### Your code runs on your wiring

Arduino on a Nano, Uno, ATmega328P or ATtiny85. MicroPython on a Pico or an ESP32 board. Python on a Raspberry Pi. Set breakpoints, step through, watch variables, or load a compiled `.hex` file and run the real machine code. Wire a pin wrong and you see it on screen, not on the bench.

| The sketch beside the board it drives | A sensor read over I²C, with sliders for what it senses |
|---|---|
| ![An Arduino sketch running against the board it drives](docs/images/arduino.png) | ![A BME280 read over I2C, with sliders for what it sees](docs/images/sensor.png) |

Displays draw, servos turn, stepper drivers count pulses and relays switch. **Any number of microcontrollers run on one clock**, talking over pins, serial or I²C.

### A sentence becomes a wired board

`555 blinker 2 Hz`, `divider 9 to 3.3`, `LED chaser`, `relay driver with arduino`, `LM386 amplifier`, `BME280 with ESP32-S3`, or `add a gas sensor` to put parts into the design that is open. It knows amplifiers, motor and relay drivers, level shifters, protection and many sensors, displays, radios and power modules by their everyday names. Parts are chosen, placed and routed, and suggestions appear as you type. It uses fixed recipes, not a language model, and says so when it does not understand.

Turn **Auto** on and any part you drop arrives with what it needs: supply, ground, an LED's resistor, a chip's capacitor, I²C pull-ups.

![A dropped LED with its resistor and supply added](docs/images/auto-drop.png)

### It solders with you

One joint at a time, with the hole numbers. The board flips to the solder side when the work is there. It can read each step aloud, take a foot pedal, and check your meter readings at the end.

![Build mode on the mirrored solder side, with the current joint marked](docs/images/build-mode.png)

### It helps when the board does not work

- **Fault finder.** Type what your meter reads. It tries every bad joint, reversed diode, wrong resistor and solder bridge in the simulator, and lists the ones that explain your reading.
- **Photo compare.** Lay a photo of your board over the plan. On perfboard it rings missing solder and likely bridges.
- **Real part values.** See what 5 % resistors and 20 % capacitors can do to each net before you buy them.

### It catches mistakes while they are free

Reversed parts, missing resistors, shorts, 5 V into 3.3 V pins, overloaded pins, copper that does not match the circuit, parts too tall for the case, a hot part beside a temperature sensor. Click a finding to see it on the board; `F8` steps to the next.

![A 555 blinker, placed, routed and checked](docs/images/screenshot.png)

### Watch the electricity

Copper takes the colour of its voltage. A four-channel scope measures frequency and duty. A timeline shows every pin with the bytes sent over I²C, SPI and serial, and exports to PulseView or GTKWave.

| Voltages and scope | Every pin over time |
|---|---|
| ![Simulating the blinker, with copper coloured by voltage and a scope trace](docs/images/simulate-mode.png) | ![A timeline of the pins with the I2C bytes on them](docs/images/signals.png) |

## Every feature

### Boards and layout

| Feature | What you get |
|---|---|
| Three board types | Perfboard, stripboard with track cuts, and solderless breadboard. Move a project between them |
| Off-board parts | Pots, jacks, switches and batteries on coloured flying leads, with lengths |
| Case and drilling | Place the case parts in a Hammond or Tayda box, or your own, and print a 1:1 drill template |
| Board settings | Size, hole spacing, edge, thickness. Fit the board to the layout in one click |
| Optimise layout | Moves, turns and swaps parts for less wire and fewer jumpers. On 20 test circuits, median wire length plus jumpers fell from 31.5 to 18 compared with Auto-place and Route |
| Placement | Standing resistors and diodes, keep in place, overhang, mounting holes, turn or flip the view |
| Groups | Box select, copy and paste with wiring, align, space evenly, rotate as one, reusable blocks |
| Notes | Write on holes and move name tags; they print too |

| Parts hanging off the board | On stripboard |
|---|---|
| ![A switch, a pot and a jack joined to the board by coloured wires](docs/images/off-board.png) | ![The 555 blinker on stripboard](docs/images/stripboard.png) |

### Wiring and schematic

| Feature | What you get |
|---|---|
| Autorouter | Four styles, compared side by side. Hand-laid copper stays |
| Hand wiring | Solder traces and jumpers with corners, drag to reroute, erase |
| Schematic | The same circuit as symbols, editable both ways, with net labels |
| Nets | Click two pins, rename, tidy, find a net or a part, select everything alike |

### Parts

| Feature | What you get |
|---|---|
| 554 built in | 517 of them work in the simulator, connectors included. Search by name, pin or type |
| Trust marks | Every pinout says what it rests on; 97 are compared pin by pin with the maker's datasheet |
| Your module, not the average one | Set a different pin order, enter measured sizes, print a 1:1 footprint to lay it on |
| Your own parts | Describe a chip, module or analog sensor with its own sliders |
| Report a wrong pinout | One click opens a filled-in GitHub issue |
| Parts drawer | What you own, what is missing, close substitutes, shopping list |

### Code and simulation

| Feature | What you get |
|---|---|
| Editor | Names and help as you type, your wired pins offered by name, errors with line numbers |
| Debugger | Breakpoints, step, variables, serial monitor and plotter |
| Libraries | Common Arduino, Pico and Raspberry Pi libraries for displays, sensors and motors |
| Devices | I²C, SPI, 1-Wire and serial parts, colour TFTs, NeoPixels, keypads, encoders, motors |
| Controls | Press, lock, switch, turn and set sensor values while it runs |
| Regulators | Heat, dropout and current limits |
| Live bench (experimental) | Run on a real Pico over USB and compare its output with the simulator. Not yet tried on a real board |

### 3D, print and documents

![The blinker board in 3D](docs/images/view3d.png)

| Feature | What you get |
|---|---|
| 3D view | Parts, joints and jumpers; too-tall parts in red |
| 3D files | `.step` for CAD, `.glb` for Blender, PNG pictures |
| True-size prints | Both sides of the board at 1:1 |
| Wire cut sheet | Every jumper and lead with length and colour |
| Build guide | A page with pictures and tick boxes for the bench or phone |
| Datasheet PDF | Cover, parts, pinouts, schematic, board, 3D and assembly steps |

### In and out

| In | Out |
|---|---|
| KiCad schematics and netlists, with updates that keep your layout | KiCad PCB and Gerber (no board made from them has been built yet) |
| Wokwi projects, sketch included | Netlist, SPICE, BOM, shopping list, wire list |
| Project files, drag and drop | SVG and PNG, STEP, share links |
| | A test program for Arduino, Pico or Raspberry Pi |

### For scripts and AI agents

An agent can do the whole job for you: the [MCP server](docs/command-line.md) creates a project from a sentence or a parts list, edits it, imports KiCad and Wokwi designs, simulates the code, finds faults from your meter readings and exports files. You then open the result in the app, from the project file or a share link. The [agent skill](skills/perfwright/SKILL.md) teaches Claude and other agents how.

```json
{
  "mcpServers": {
    "perfwright": { "command": "node", "args": ["/path/to/perfwright-app/bin/perfwright.mjs", "mcp"] }
  }
}
```

It runs from a clone of this repository (Node 22+; simulation also needs `npm ci && npm run build`, with Rust). The router, checks and exports run from a terminal too:

```console
$ node bin/perfwright.mjs check examples/555-blinker.json
Board 30 x 20, 9 parts, 7 nets: 7 wired, 0 open, 0 short
```

### Your work stays yours

| Feature | What you get |
|---|---|
| Projects | Saved as you type, many at once |
| Files | Ctrl+S writes back to your file (Chrome, Edge, desktop); the desktop app opens `.perfwright` files on a double-click |
| Updates | The desktop app says when a release is out and shows what changed. It only reads the release list from GitHub, and you can turn it off |
| Version history | Named versions, automatic ones before Route and Auto-place, undo list |
| Back up and restore | Everything in one file |
| Share a link | The whole board in the link itself; nothing is stored on a server |
| Offline | One HTML file, an installable web app, or a desktop app |

### Made to fit you

| Feature | What you get |
|---|---|
| Four modes | Design, Code, Simulate and Build each lay the window out for the job |
| Next step | A line that says what to do next, with a button that does it |
| Command search | `Ctrl K` finds commands, parts, projects, nets and demos; `?` lists shortcuts |
| Right-click menus | On parts, the board and the window |
| Settings | Dark or light, text size, spacing, accent colour, tool letters, hide or move any bar |
| Phone and tablet | Pinch, tap and follow the build steps at the bench |

| Right-click a part | Light theme with notes |
|---|---|
| ![The right-click menu of a resistor](docs/images/part-menu.png) | ![The light theme with two notes written on the board](docs/images/light-notes.png) |

<details>
<summary><b>More screenshots</b>: schematic, breadboard, board settings, layout menu, versions, pin help</summary>

| Schematic | Breadboard |
|---|---|
| ![The schematic drawn from the same nets](docs/images/schematic.png) | ![The blinker on a solderless breadboard](docs/images/breadboard.png) |
| ![Board settings: hole spacing, edge, thickness and part sizes](docs/images/board-settings.png) | ![The layout menu with a tick beside each bar that is shown](docs/images/layout-menu.png) |
| ![Two named versions of a board, ready to restore](docs/images/versions.png) | ![The wired pins offered while typing MicroPython](docs/images/python.png) |

</details>

## By the numbers

<img src="docs/images/parts-by-kind.svg" alt="Bar chart of the built-in parts by kind">

<img src="docs/images/parts-checked.svg" alt="Bar chart of how the parts were checked">

## Install

Nothing to install: the [web app](https://cvcvka5.github.io/perfwright-app/) works offline after the first visit. Or take the newest [release](https://github.com/cvcvka5/perfwright-app/releases/latest):

| System | File |
|---|---|
| Windows 10 or 11 | `Perfwright_…_x64-setup.exe` |
| Ubuntu 22.04+, Debian 12+, Mint | `Perfwright_…_amd64.deb` |
| Fedora, openSUSE | `Perfwright-…x86_64.rpm` |
| Other Linux | `Perfwright_…_amd64.AppImage` |
| macOS 11+, Apple silicon | `Perfwright_…_aarch64.dmg` |
| Any system | `perfwright-….html`, opened in a browser |

The installers are not signed with a paid certificate, so Windows and macOS warn you on first start. [Installing](docs/install.md) shows how to get past that and how to check a download.

## Before you solder

Most part data is **not taken from datasheets**. Each part shows how well it was checked, and pin order on cheap modules differs between sellers, so compare with the part in your hand. 104 body sizes are unverified; measure those before you build around them. The simulator uses generic models, so treat its numbers as a sanity check. Perfwright is for low-voltage projects, not mains wiring.

## Contribute

A wrong pinout, a missing part, an unclear sentence: all of it helps, and many fixes need no programming. See [CONTRIBUTING.md](CONTRIBUTING.md) and [the architecture page](docs/architecture.md).

```sh
git clone https://github.com/cvcvka5/perfwright-app.git
cd perfwright-app && npm ci
rustup target add wasm32-unknown-unknown
npm run dev        # http://localhost:5173, reloads when you save
```

It needs Node 22+ and Rust 1.92+.

Plans are in the [roadmap](docs/roadmap.md). Report security problems [privately](SECURITY.md).

## Licence

[Apache-2.0](LICENSE). Some part data comes from [Perfboard Studio](https://github.com/medinstech/perfboard-studio), also Apache-2.0. See [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.md).
