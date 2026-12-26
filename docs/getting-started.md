# Your first board

In five minutes you will make a blinking LED circuit, watch it blink and get the soldering steps for it. You need no parts, no account and no installation.

**Open [the web app](https://cvcvka5.github.io/perfwright-app/)** on a computer. A phone works too: the buttons are at the bottom.

## The screen in one minute

| Where | What is there |
|---|---|
| Top | **Design**, **Code**, **Simulate** and **Build**: the four things you can do |
| Left | The parts you can add |
| Middle | Your board |
| Right | About the selected part, the checks, the connections (**Nets**) and the **Tools** |
| Above the board | A line that says what to do next, with a button that does it |

Lost? Press `Ctrl`+`K` (`Cmd`+`K` on a Mac) and type what you want.

## 1. Make the circuit

Click the box at the top right, type `555 blinker 2 Hz` and press **Make**.

**You should see** a board with a chip, a red LED, a few resistors and capacitors, already connected.

![A 555 blinker, placed, routed and checked](images/screenshot.png)

## 2. Look at it

- **Click a part** to see its pins and value.
- **Drag a part** to move it. `R` rotates it, `Del` removes it.
- **`Ctrl`+`Z`** undoes anything.
- **Solder side** (above the board) turns the board over, mirrored as your real board will look.

## 3. Check it

Open **Checks** on the right. It should say **Ready to solder**.

If it lists a problem, click it to see where it is on the board.

## 4. Watch it run

Click **Simulate** at the top.

**You should see** the LED blink. Click any pin or wire to draw its voltage as a curve. Click it again to remove the curve.

![The blinker running, with a curve of one net](images/simulate-mode.png)

## 5. Solder it

Click **Build** at the top. Each step shows one part or one joint on the board and says which holes to use.

Press `Enter` when a step is done. The last steps tell you what to measure before and after you connect power.

![A build step on the solder side](images/build-mode.png)

No parts yet? **Tools > Parts drawer** lists what you still need.

## If the real board does not work

Open **Tools > Fault finder** and type what your meter shows. It names the joints or parts that would explain those readings.

## Next

- [Tutorials](tutorials.md): your own code, your own parts, breadboard
- [User guide](user-guide.md): every feature
