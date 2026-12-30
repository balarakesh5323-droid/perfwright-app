// The first-run tour: four cards over the board that point at where to add parts, wire, check and build.

const TOUR_SEEN = 'perfwright-tour';
const TOUR = [
  [
    '#left, button[data-sheet="parts"]',
    'Add parts',
    'Pick a part in the library, then click the board to place it. A demo circuit is a quick start too.',
  ],
  ['#route', 'Wire them', 'Click a pin, then another, to connect them. Route lays the copper.'],
  ['#tabs [data-t="checks"]', 'Check', 'Checks lists what is wrong and where. Click a line to see it on the board.'],
  ['#modes [data-mode="build"]', 'Build', 'Build takes you through soldering, one step at a time.'],
];
let tour = null; // the card that shows, or null

function showTour(step) {
  const [target, title, text] = TOUR[step],
    last = step === TOUR.length - 1;
  endTour();
  tour = step;
  [...document.querySelectorAll(target)].find(el => el.offsetParent)?.classList.add('tour-at');
  $('tour').innerHTML = `<small>${step + 1} of ${TOUR.length}</small><h3>${title}</h3><p>${text}</p>
    <div class="row"><button class="primary" data-tour="${last ? 'end' : 'next'}">${last ? 'Done' : 'Next'}</button>
    ${last ? '' : '<button data-tour="end">Skip tour</button>'}</div>`;
  $('tour').hidden = false;
}
function endTour() {
  tour = null;
  document.querySelector('.tour-at')?.classList.remove('tour-at');
  $('tour').hidden = true;
}
// once, to someone with nothing saved here; without storage it could not be remembered, so it stays away
function firstTour() {
  // set by the browser tests; writing storage before the page loads loses saved projects now and then on file://
  if (window.__seenTour) return;
  try {
    if (localStorage.getItem(TOUR_SEEN) || localStorage.getItem('perfwright') || localStorage.getItem(STORE_KEY))
      return;
    localStorage.setItem(TOUR_SEEN, '1');
  } catch {
    return;
  }
  showTour(0);
}
$('tour').onclick = e => {
  const act = e.target.closest('[data-tour]')?.dataset.tour;
  if (act === 'next') showTour(tour + 1);
  else if (act) endTour();
};
