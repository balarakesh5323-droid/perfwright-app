// The ruler: two clicks on the board give the distance between two holes.

let tape = null; // null when off, else { a, b }, holes; b follows the pointer until the second click
function startMeasure() {
  setTool('select');
  tape = {};
  toast('Click two holes to measure between them. Esc ends.');
}
function stopMeasure() {
  tape = null;
  S()?.querySelector('.tape')?.remove();
}
function measureClick(hole) {
  tape = !tape.a || tape.done ? { a: hole } : { ...tape, b: hole, done: true };
  drawTape();
}
function measureMove(hole) {
  if (tape.a && !tape.done) {
    tape.b = hole;
    drawTape();
  }
}
function drawTape() {
  const s = S();
  s?.querySelector('.tape')?.remove();
  if (!s || !tape?.a || view === 'schematic') return;
  const { a, b = a } = tape,
    across = Math.abs(a[0] - b[0]),
    down = Math.abs(a[1] - b[1]),
    mm = (Math.hypot(across, down) * pitchNow()).toFixed(1),
    x = (cx(a[0]) + cx(b[0])) / 2,
    y = (cy(a[1]) + cy(b[1])) / 2 - CELL * 0.5,
    g = document.createElementNS('http://www.w3.org/2000/svg', 'g'),
    dot = h =>
      `<circle cx="${cx(h[0])}" cy="${cy(h[1])}" r="${CELL * 0.3}" fill="none" stroke="#fff" stroke-width="2"/>`;
  g.setAttribute('class', 'tape');
  g.setAttribute('pointer-events', 'none');
  g.innerHTML = `<path d="M${cx(a[0])} ${cy(a[1])}L${cx(b[0])} ${cy(b[1])}" stroke="#fff" stroke-width="2" stroke-dasharray="5 3"/>${dot(a)}${dot(b)}<text x="${x}" y="${y}" transform="rotate(${-spin * 90} ${x} ${y})" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${mm} mm (${across} × ${down} holes)</text>`;
  s.appendChild(g);
}
