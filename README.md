<div align="center">

<img src="docs/images/banner.png" width="100%" alt="Perfwright: design it, check it, solder it">

**Type what you want to build. Get a wired board, run your real Arduino or Python code on it, then solder it one joint at a time.**

[![Open in your browser](https://img.shields.io/badge/Open_in_your_browser-e3b341?style=for-the-badge)](https://cvcvka5.github.io/perfwright-app/)
[![Download](https://img.shields.io/badge/Download-Windows_·_macOS_·_Linux-2d3748?style=for-the-badge)](https://github.com/cvcvka5/perfwright-app/releases/latest)

[![Release](https://img.shields.io/github/v/release/cvcvka5/perfwright-app)](https://github.com/cvcvka5/perfwright-app/releases/latest)
[![CI](https://github.com/cvcvka5/perfwright-app/actions/workflows/ci.yml/badge.svg)](https://github.com/cvcvka5/perfwright-app/actions/workflows/ci.yml)
[![Licence](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)

Free · No account · Works offline · Your projects are not uploaded anywhere

[First board](docs/getting-started.md) · [Tutorials](docs/tutorials.md) · [User guide](docs/user-guide.md) · [FAQ](docs/faq.md) · [Discussions](https://github.com/cvcvka5/perfwright-app/discussions)

![A sentence becomes a wired board, a part is moved and its wires follow, and the Arduino sketch blinks the LEDs](docs/images/demo.gif)

</div>

Perfwright is for anyone who builds on perfboard, stripboard or breadboard and would rather find the mistake before soldering it in.

## Try it in a minute

1. Open the [web app](https://cvcvka5.github.io/perfwright-app/).
2. Type `555 blinker 2 Hz` in the box at the top and press **Make**.
3. Choose **Simulate** and watch the LED blink. Choose **Build** to solder it.

No sentence in mind? Pick one of 28 ready-made circuits, from a voltage divider to ESP32 sensors.

## What it does

### Runs your code on your wiring

Arduino on a Nano, Uno, ATmega328P or ATtiny85, MicroPython on a Pico or ESP32 board, Python on a Raspberry Pi. Set breakpoints, step, watch variables, or load a compiled `.hex`. Wire a pin wrong and you see it on screen, not on the bench. **Any number of microcontrollers run on one clock**, talking over pins, serial or I²C.

| The sketch beside the board it drives | A sensor over I²C, with sliders for what it senses |
|---|---|
| ![An Arduino sketch running against the board it drives](docs/images/arduino.png) | ![A BME280 read over I2C, with sliders for what it sees](docs/images/sensor.png) |

### Turns a sentence into a wired board

`555 blinker 2 Hz`, `divider 9 to 3.3`, `LED chaser`, `relay driver with arduino`, or `add a gas sensor` for the design that is open. Parts are chosen, placed and routed, from fixed recipes rather than a language model. It says so when it does not understand. Turn **Auto** on and any part you drop arrives with what it needs: supply, ground, an LED's resistor, a chip's capacitor, I²C pull-ups.

### Catches mistakes while they are free

Reversed parts, missing resistors, shorts, 5 V into 3.3 V pins, overloaded pins, copper that does not match the circuit, parts too tall for the case. Click a finding to see it on the board.

![A 555 blinker, placed, routed and checked](docs/images/screenshot.png)

### Solders with you

One joint at a time, with hole numbers. The board flips to the solder side when the work is there. It can read each step aloud, take a foot pedal, and check your meter readings at the end.

![Build mode on the mirrored solder side, with the current joint marked](docs/images/build-mode.png)

### Helps when the board does not work

- **Fault finder.** Type what your meter reads. It lists the bad joints, reversed diodes, wrong resistors and solder bridges that would explain it.
- **Photo compare.** Lay a photo of your board over the plan. On perfboard it rings missing solder and likely bridges.
- **Tolerance.** See what 5 % resistors and 20 % capacitors can do to each net.

### Shows the electricity

Copper takes the colour of its voltage. A four-channel scope measures frequency and duty. A timeline shows every pin, with I²C, SPI and serial bytes, and exports to PulseView or GTKWave.

| Voltages and scope | Every pin over time |
|---|---|
| ![The blinker with copper coloured by voltage and a scope trace](docs/images/simulate-mode.png) | ![A timeline of the pins with the I2C bytes on them](docs/images/signals.png) |

## Everything else

### Lay out the board

- Perfboard, stripboard with track cuts, or solderless breadboard, and move a project between them.
- Wires **follow a part you move** and are routed again while you drag.
- Autorouter in four styles compared side by side. Hand-laid copper and locked jumpers stay.
- Hand wiring with corners, drag to reroute, wire colours, wire thickness with a current warning, an eraser you sweep.
- **Optimise layout** moves, turns and swaps parts. On 20 test circuits, median wire length plus jumpers fell from 31.5 to 18 compared with Auto-place and Route.
- Off-board pots, jacks, switches and batteries on coloured leads; place them in a case and print a drill template.
- Box select, copy and paste with wiring, align, rotate as a group, reusable blocks.
- Rename any part, write notes on holes, measure with a ruler, set the board size or fit it to the layout.

| Parts off the board | Stripboard |
|---|---|
| ![A switch, a pot and a jack joined to the board by coloured wires](docs/images/off-board.png) | ![The 555 blinker on stripboard](docs/images/stripboard.png) |

### Draw the schematic

The same circuit as symbols, editable both ways, with net labels. **Tidy up** places connected parts side by side.

![The schematic drawn from the same nets](docs/images/schematic.png)

### Write the code

- An editor that behaves as you expect: `Ctrl S` to save, `*` on unsaved files, bracket closing, line moving, suggestions with your wired pins by name.
- Programs of more than one file, one program for each board.
- Common Arduino, Pico and Raspberry Pi libraries for displays, sensors and motors.
- Displays draw, servos turn, stepper drivers count pulses, relays switch. Press, turn and set sensor values while it runs.
- Regulator heat, dropout and current limits.
- Experimental: run on a real Pico over USB and compare with the simulator. Not yet tried on a real board.

### Parts

- 554 built in, 517 of them work in the simulator, connectors included. Search by name, pin or type.
- Every pinout says what it rests on; 97 are compared pin by pin with the maker's datasheet.
- Change a module's pin order, enter measured sizes, print a 1:1 footprint, or make your own part.
- A parts drawer: what you own, what is missing, close substitutes, shopping list.

<img src="docs/images/stats.svg" alt="554 parts, 517 simulated, 435 with a sourced body size, 3 board types">

### 3D, print and export

![The blinker board in 3D](docs/images/view3d.png)

| In | Out |
|---|---|
| KiCad schematics and netlists, with updates that keep your layout | KiCad PCB and Gerber (no board made from them has been built yet) |
| Wokwi projects, sketch included | Netlist, SPICE, BOM, shopping list, wire cut sheet |
| Project files, drag and drop | STEP, GLB, SVG, PNG, share links |
| | Build guide, datasheet PDF, both sides at 1:1 |
| | A test program for Arduino, Pico or Raspberry Pi |

### Your work stays yours

Projects are kept on your computer as you work, with named versions, automatic versions before Route and Auto-place, and one-file backup. `Ctrl S` writes back to your file in Chrome, Edge and the desktop app. A share link carries the whole board in the link itself. The desktop app tells you about new releases by reading the list on GitHub, and you can turn that off.

### Made to fit you

Design, Code, Simulate and Build modes, `Ctrl K` command search, right-click menus, dark or light theme, text size and accent colour, bars you can hide or move, and pinch and tap on phones and tablets.

| Right-click a part | Light theme with notes |
|---|---|
| ![The right-click menu of a resistor](docs/images/part-menu.png) | ![The light theme with two notes written on the board](docs/images/light-notes.png) |

<details>
<summary><b>More screenshots</b></summary>

| Breadboard | Pins offered by name |
|---|---|
| ![The blinker on a solderless breadboard](docs/images/breadboard.png) | ![The wired pins offered while typing MicroPython](docs/images/python.png) |
| ![Board settings: hole spacing, edge, thickness and part sizes](docs/images/board-settings.png) | ![Two named versions of a board, ready to restore](docs/images/versions.png) |

<img src="docs/images/parts-by-kind.svg" alt="Bar chart of the built-in parts by kind">

<img src="docs/images/parts-checked.svg" alt="Bar chart of how the parts were checked">

</details>

## For scripts and AI agents

An agent can do the whole job for you: the [MCP server](docs/command-line.md) creates a project from a sentence or a parts list, edits it, imports KiCad and Wokwi designs, simulates the code, finds faults from your meter readings and exports files. You then open the result in the app, from the project file or a share link. The [agent skill](skills/perfwright/SKILL.md) teaches an agent how.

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

A wrong pinout, a missing part, an unclear sentence: all of it helps, and many fixes need no programming. [CONTRIBUTING.md](CONTRIBUTING.md) shows how.

```sh
git clone https://github.com/cvcvka5/perfwright-app.git
cd perfwright-app && npm ci
rustup target add wasm32-unknown-unknown
npm run dev        # http://localhost:5173, reloads when you save
```

It needs Node 22+ and Rust 1.92+. More: [architecture](docs/architecture.md) · [roadmap](docs/roadmap.md) · report security problems [privately](SECURITY.md).

## Licence

[Apache-2.0](LICENSE). Some part data comes from [Perfboard Studio](https://github.com/medinstech/perfboard-studio), also Apache-2.0. See [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.md).
