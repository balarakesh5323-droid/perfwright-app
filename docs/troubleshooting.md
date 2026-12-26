# If something goes wrong

Try `Ctrl`+`Z` first: it undoes the last change.

## Starting and saving

| Problem | What to do |
|---|---|
| My projects are gone | Look in the same app or browser you made them in. Clearing site data or using a private window removes them. Import any `.json` files you exported |
| It says "Not saved" | The browser's storage is full or blocked. Export the project, then delete old ones from the project list |
| Windows or macOS refuses to start the app | The builds are not signed with a paid certificate. [Installing](install.md) shows how to continue |
| The Linux window is blank or flickers | Usually WebKitGTK and the graphics driver. Start it with `WEBKIT_DISABLE_DMABUF_RENDERER=1 perfwright` |

## Designing

| Problem | What to do |
|---|---|
| A net could not be routed | Make the board bigger, move the parts apart, or choose **Fewest bridges** in the list beside **Route**. Then press **Route** |
| Nothing happens when I drop a part | With **Auto** off, a part only lands. Switch **Auto** on to get its supply and helper parts |
| The sentence box does not understand me | It knows a fixed [list of recipes](user-guide.md#describing-a-circuit). Try a demo instead |
| A part is not in the list | Make it with **New part**, or [ask for it](https://github.com/cvcvka5/perfwright-app/issues/new/choose) |
| A pinout is wrong | Choose **My module differs** in the Part panel, and [report it](https://github.com/cvcvka5/perfwright-app/issues/new?template=part.yml) with a link to the datasheet |

## Simulating

| Problem | What to do |
|---|---|
| Nothing lights up | Open **Checks** first. A missing connection or supply is listed there |
| A part is left out | It has no model. The list in Simulate names those parts |
| There is no code editor | Put a board that runs a program on the design first, such as an Arduino or a Pico |
| My sketch does not compile | Click the problem under the code to go to its line. For libraries that are not included, load a compiled `.hex` file |

## The real board

| Problem | What to do |
|---|---|
| It does not work | **Tools > Fault finder**: type your meter readings and it names likely faults |
| I am not sure the solder is right | **Tools > Compare with a photo** lays your photo over the plan |

Still stuck? [Open an issue](https://github.com/cvcvka5/perfwright-app/issues/new/choose) and attach the exported project. Read it first if you typed anything private into names, notes or code.
