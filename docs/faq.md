# Frequently asked questions

## Starting

**Do I need to install anything?** No. Open [the web app](https://cvcvka5.github.io/perfwright-app/). Desktop apps exist too: see [Installing](install.md).

**Is it free? Do I need an account?** It is free and open source (Apache-2.0), with no account.

**Does it work without internet?** Yes. The web app keeps working after the first visit, and the single HTML file and desktop apps need no network. The desktop app asks GitHub at start whether there is a newer release; without a network it just carries on, and "Stop checking" on the notice turns it off.

**Does it work on a phone?** Yes. A common way is to design on a computer and follow the build steps on the phone at the bench. See [On a phone or tablet](user-guide.md#on-a-phone-or-tablet).

**I do not know electronics well. Is this for me?** Start with a demo or a sentence such as `LED from 5 V 10 mA`. The checks point out missing resistors and reversed parts. Keep to low voltages.

## Designing

**Is the box at the top an AI?** No. It is a set of fixed recipes, and it says so when it does not understand. See [the list](user-guide.md#describing-a-circuit).

**My part is not in the list.** Choose **New part** above the part list, and give its pins and size. See [Your own parts](user-guide.md#your-own-parts).

**My module has another pin order than the drawing.** Open the **Part** panel and choose **My module differs**. See [the steps](user-guide.md#modules-with-another-pin-order).

**Can I trust the pinouts?** Each part says how well it was checked. Many are not compared with a datasheet, so look at the printing on your own part before soldering. See [Can you trust a part?](user-guide.md#can-you-trust-a-part)

## Code and simulation

**Which boards run code?** Arduino Nano, Uno, Pro Mini, ATmega328P and ATtiny85 run sketches. Raspberry Pi Pico, XIAO, NodeMCU, Wemos D1 mini and ESP32 boards run MicroPython. Larger Raspberry Pi boards run Python. Wi-Fi and Bluetooth are not simulated.

**My Arduino library is not included.** Compile in the Arduino IDE, export the compiled binary and load the `.hex` file. See [Arduino code](user-guide.md#arduino-code).

**Why does a part say "not simulated"?** It has no model, so results around it are incomplete.

**Why does my change not show when I run?** Run uses the saved code. Press `Ctrl`+`S` first; a `*` beside the file name means it is not saved.

**Why did two parts get connected when I put them close?** A part one hole from a pin is joined to it. Switch that off with the chain button above the board (on a phone, **Join touching pins** in the board's menu), or hold `Alt` while you let go. **Undo** takes a join back.

**Can it upload to my real board?** For a Pico with MicroPython, the experimental [Live bench](user-guide.md#live-bench-experimental) can run your program over USB. It has not been tried on a real board yet. Arduino sketches are uploaded with the Arduino IDE.

## Files and safety

**Where are my projects?** In the storage of the browser or app you used. Use **Back up everything** (Export menu) to keep a copy or move to another computer.

**Can I send a board to someone?** **Share a link** puts the whole board in the link itself. Nothing is stored on a server.

**Can it make a printed circuit board?** It exports KiCad PCB and Gerber files. No board made from them has been built and tested, so check them before ordering.

**Can I use it for mains wiring?** Please do not. It is made for small low-voltage boards, and its checks do not cover mains safety.

**I found a mistake.** [Report it](https://github.com/cvcvka5/perfwright-app/issues/new/choose). A wrong pinout is the most useful report there is.
