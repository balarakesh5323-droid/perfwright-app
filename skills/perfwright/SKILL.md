---
name: perfwright
description: Create, edit, check, simulate and export Perfwright circuit layouts (perfboard, stripboard, breadboard) that open in the Perfwright web app. Use when someone asks for a circuit, board layout, wiring plan, microcontroller project or build guide as a Perfwright project.
---

# Perfwright

Make project files that the person opens at https://cvcvka5.github.io/perfwright-app/ to view and edit.

## Setup

Use the `perfwright` MCP server. If it is not connected, run it from a clone of the repository (Node 22 or newer):

```json
{ "mcpServers": { "perfwright": { "command": "node", "args": ["/path/to/perfwright-app/bin/perfwright.mjs", "mcp"] } } }
```

`simulate_project` and `diagnose_board` also need the simulator built once: `npm ci && npm run build` (needs Rust).

## Workflow

1. **Find parts.** `search_parts`, then `describe_part` for pin names before wiring anything. Never guess ids or pins.
2. **Create.** `create_project` with one of:
   - `description`: a sentence such as `"555 blinker 2 Hz"` (see `list_library` kind `circuits`);
   - `demo`: a built-in example with code (`list_library` kind `demos`);
   - `parts` and `nets`: your own circuit, placed and routed for you.
3. **Check.** Read `errors`, `warnings`, `open` and `short` in the reply. Fix with `edit_project` until all are empty or explained.
4. **Simulate** when the circuit has a supply or a program. Compare the voltages, LED currents and outputs with what was asked.
5. **Hand over.** Give the person the file path (app: **Open**) or a `share_link` (it opens a preview; **Open a copy** makes it editable). Say what you could not verify.

## Example

```json
{
  "out": "blink.json",
  "parts": [
    { "ref": "M1", "id": "arduino-nano", "x": 2, "y": 2 },
    { "ref": "R1", "id": "res-quarter", "value": "330" },
    { "ref": "D1", "id": "led-5mm" }
  ],
  "nets": { "LED": ["M1.D13", "R1.1"], "A": ["R1.2", "D1.A"], "GND": ["D1.K", "M1.GND"] },
  "program": true,
  "share": true
}
```

- Pins are `REF.number` or `REF.name`. A name that sits on several pins takes the first free one.
- A part without `x` and `y` is placed for you. One with both stays there.
- A net called `GND` is ground. A board without a supply part gets an assumed 5 V on `VCC` in the simulator.

## edit_project operations

All operations run in order; if one fails, nothing is saved. Positions are holes, `(0, 0)` top left.

| Area | `op` and its fields |
|---|---|
| Project | `set_name` name · `set_info` name, description, author, version |
| Board | `set_board` kind (`perf`, `strip`, `bread`), cols, rows, pitch, border, thickness, maxH · `trim_board` · `shrink_board` · `fit_board` · `corner_mounts` · `toggle_mount` x, y |
| Parts | `add_part` id, value, x, y, rot (0 to 3), exact, auto, fixed, on_case · `add_parts_from_text` text · `remove_part` ref, with_helpers · `move_part` ref, x, y, rot · `set_value` ref, value · `stand_up` ref, up · `lock` refs, locked |
| Groups | `move_group` refs, dx, dy · `turn_group` refs, turns · `lock_group` refs · `align` refs, axis (`x`, `y`) · `spread` refs, axis |
| Nets | `connect` pins, net · `disconnect` pin · `rename_net` from, to · `name_pin` pin, name · `delete_net` name · `clear_nets` unnamed_only |
| Layout | `place` · `route` profile · `optimise` effort (1 to 3) · `autofix` · `add_conductor` kind (`trace`, `wire`), from [x,y], to [x,y], via · `remove_conductor` kind, index · `clear_routes` · `cut_strip` x, y, between |
| Notes and checks | `add_note` x, y, text · `edit_note` index, x, y, text · `ignore_finding` code, message · `restore_finding` key |
| Code | `set_program` board, code, file (empty code removes the file) · `generate_program` board |
| Own parts | `define_part` spec {name, rows, count, spacing, width, length, height (mm), pins [{name, role}]} · `set_pinout` id, order · `set_measured` id, size {width, length, height, spacing} |
| Blocks | `save_block` refs, out, name · `insert_block` file, x, y |
| Case | `set_case` box, size · `arrange_case` · `case_board` face, x, y, turn · `part_to_case` ref · `part_to_board` ref · `place_on_case` ref, face, x, y, d · `add_lead` ref, pin · `move_lead` ref, pin, x, y · `drop_lead` ref, pin · `lead_length` ref, mm · `jumper_pad` id, x, y |
| Schematic | `move_symbol` ref, x, y · `turn_symbol` ref · `draw_wire` from, to, via · `erase_wire` index · `label_pin` pin, text · `tidy_schematic` |
| Build | `mark_built` steps (number or `all`) · `set_readings` readings |

## Reading and testing

- `inspect_project` include: `summary`, `parts`, `nets`, `map` (the board as text), `routes`, `findings`, `review`, `routers`, `bom`, `wires`, `steps`, `progress`, `case`, `schematic`, `programs`, `files`, `notes`. Also `explain` (a part) and `compare_with` (an older file).
- `simulate_project`: `seconds`, `inputs` (the reply lists their names), `events` such as `[{"at": 0.5, "set": {"SW1": true}}]` or `{"at": 1, "send": "on\n", "board": "M1"}`, `programs` to try code without saving, `watch`. `hex` runs a compiled file on an ATmega328P; `timeline` writes a `.vcd` of every pin and bus byte; `real_serial` compares the real board's output with the simulated one (`board` picks which board these belong to).
- `diagnose_board`: `readings` measured on a real board, or `tolerance: true`.
- `import_project`: KiCad netlist or schematic (6 or newer, or zipped), Wokwi `diagram.json` or zip, share link. `update` applies a newer KiCad export to an existing project.
- `export_project`: `format` or `formats` (with a folder as `out`): project JSON, BOM, shopping and wire lists, netlist, SPICE, report, STEP, GLB, SVG drawings, schematic, print sheet, cut and drill sheets, datasheet pages, build guide, KiCad PCB, Gerber, starter code; `footprint` with `part`. `stock` (`[{"id", "value", "count"}]`, what the user already owns) shortens the shopping list; `inspect_project` with `stock` shows what is missing and close substitutes.

## Without the server

Write the JSON yourself following the project file format (`docs/file-format.md`), then check it: `node bin/perfwright.mjs check file.json`, `route file.json -o routed.json`.

## Only in the app

The live bench over USB, PNG and PDF export (datasheet pages come out as SVG here), the photo check, version history, breakpoints and single-stepping, saving the parts drawer between sessions and view settings. The two Nano and Pico gallery demos are built here from a sentence, so they differ from the app's.

## Rules

- A clean check means the layout matches the netlist, not that the circuit is safe or does what was asked. Simulate, and say what stays untested.
- Warn before anything involving mains voltage, lithium cells or high current.
- Do not overwrite a person's file unless they asked; write to a new name.
