# Command line and agents

The same router, checks and exports run without the page. You need [Node](https://nodejs.org) 22 or newer and a copy of this repository:

```sh
git clone https://github.com/cvcvka5/perfwright-app.git
cd perfwright-app && npm ci
node bin/perfwright.mjs help
```

The project file is the one **Export > Project JSON** saves. The [file format](file-format.md) describes it.

```sh
node bin/perfwright.mjs check  board.json                 # rule, electrical and wiring problems
node bin/perfwright.mjs route  board.json -o routed.json  # route every net
node bin/perfwright.mjs export routed.json step           # one file: gerber, kicad, step, bom, guide, ...
node bin/perfwright.mjs parts  relay module               # search the parts catalogue
```

A file that is already there is not replaced unless you add `--force`. The exit status is 0 when all is well, 1 when a check finds an error or a net stays unrouted, and 2 when the command could not run, so a build script can stop on it. `check --json` prints the findings for another program to read.

## MCP server

`node bin/perfwright.mjs mcp` speaks the [Model Context Protocol](https://modelcontextprotocol.io) over standard input and output. It gives an agent four tools: `search_parts`, `check_project`, `route_project` and `export_project`. Point your agent at it with the full path:

```json
{
  "mcpServers": {
    "perfwright": { "command": "node", "args": ["/path/to/perfwright-app/bin/perfwright.mjs", "mcp"] }
  }
}
```

The server reads and writes the files the agent names, with your permissions. It does not replace a file unless the agent asks to.
