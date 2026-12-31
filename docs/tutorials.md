# Tutorials

Each lesson stands alone and takes a few minutes. They all work in [the web app](https://cvcvka5.github.io/perfwright-app/). New to Perfwright? Do [Your first board](getting-started.md) first.

| Lesson | You learn |
|---|---|
| [Run your own Arduino code](#run-your-own-arduino-code) | Change a sketch and stop it line by line |
| [Add parts yourself](#add-parts-yourself) | Build a circuit without typing a sentence |
| [Read a sensor with a Pico](#read-a-sensor-with-a-pico) | MicroPython and sliders for what the sensor sees |
| [Try it on a breadboard first](#try-it-on-a-breadboard-first) | Move a board to breadboard and back |

## Run your own Arduino code

1. Type `traffic light` in the box at the top right and press **Make**.
2. Click **Code** at the top. A sketch for your wiring is already written.
3. Press `Ctrl`+`Enter` to run it. The three LEDs light in turn.
4. Change `500` in the sketch to `100`, save with `Ctrl`+`S` and press `Ctrl`+`Enter` again. The lights change faster. A `*` beside the file name means it is not saved yet.
5. Click the number of the line with `count++` to stop there. **Step** runs one line, **Variables** shows the values, **Continue** goes on.

![A sketch beside the board it drives](images/arduino.png)

To use it on a real Arduino, choose **Export > Arduino sketch** and upload the file with the Arduino IDE.

## Add parts yourself

1. Choose **New project** (the page icon at the top right).
2. Switch **Auto** on, above the board.
3. Type `LED 5 mm` in the search box on the left, click the part, then click on the board.

**You should see** the LED arrive with a resistor and a supply connector, already wired.

![A dropped LED with its resistor and supply added](images/auto-drop.png)

To wire by hand instead, switch **Auto** off. Then click one pin and another pin: that says they belong together. Press **Route** and the wires are laid for you.

## Read a sensor with a Pico

1. Type `BME280 with Pico` and press **Make**.
2. Click **Code**. A program for your wiring is already written. Press `Ctrl`+`Enter`.
3. **Serial** prints the temperature.
4. Move the **temperature** slider on the right. The printed number follows.

![A sensor read over I2C, with sliders for what it sees](images/sensor.png)

## Try it on a breadboard first

1. Type `555 blinker 2 Hz` and press **Make**.
2. In the list above the board, change **Perfboard** to **Breadboard**.
3. Click **Build**. The steps use the names printed on a breadboard, such as `e12`.
4. When it works, change the list back to **Perfboard**.

![The blinker on a solderless breadboard](images/breadboard.png)

The [user guide](user-guide.md) covers everything else.
