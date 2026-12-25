// What the camera does while you scroll. Every object is pinned to the screen and each step takes one screen of scrolling.
// see: 'whole', 'apart' or [x, y, height, width] of the area to show. at: where that spot sits on a wide screen (0 left, 1 right).
// phone: height of the area on a phone, if it has to be different. aside: how far the piece moves over on a phone, to leave room for a shot. go: what to do there, one after the other. every: seconds between two of them. under: on a phone the text goes below the piece (the .say in museum.html needs the class under too). clear: on a wide screen everything left of this spot is kept free for the text, so the piece moves right and gets smaller if the window is narrow. The last step is always the one you control yourself.
export const STORY = {
  machine: [
    { see: 'whole', at: 0.67, turn: -0.12 },
    { see: [0, 1.4, 6.2, 5.4], at: 0.7, turn: 0.22, tilt: 0.03 },
    { see: [0, 0.1, 7.4, 5.4], at: 0.7, turn: -0.18, tilt: 0.1, go: [0], every: 7.5 },
    { see: 'apart', at: 0.67, turn: 0.1, tilt: 0.16, apart: 1 },
    { see: 'free' },
  ],
  staff: [
    { see: 'whole', at: 0.6, turn: 0 },
    { see: [0.1, 3.2, 4.5, 3.9], at: 0.7, turn: -0.28, tilt: 0.02 },
    { see: [0.3, 2.9, 7.6, 5.4], at: 0.6, turn: 0.1, go: [0, 1, 2], every: 3.1 },
    { see: 'apart', at: 0.67, turn: 0.16, tilt: 0.16, apart: 1 },
    { see: 'free' },
  ],
  bow: [
    { see: 'whole', at: 0.62, turn: -0.42, aside: 0.4 },
    { see: [0.2, -0.1, 9.4, 5.6], at: 0.57, phone: 12.2, turn: -0.3, aside: 1.6, go: [0], every: 4.2 },
    { see: 'whole', at: 0.51, turn: -0.2, aside: 2, go: [1], every: 5 },
    { see: 'whole', at: 0.51, turn: -0.34, aside: 2, go: [2], every: 7.5 },
    { see: 'apart', at: 0.68, turn: -0.1, tilt: 0.12, apart: 1 },
    { see: 'free' },
  ],
  // 2 stops it, 0 spins it, 1 turns it over. It keeps doing that until the next order, so each step gives one order only
  scythe: [
    { see: 'whole', at: 0.64, clear: 0.42, turn: -0.24, go: [2], every: 1e9 },
    { see: [0, -4.4, 5.6, 4.4], at: 0.7, turn: 0.2, tilt: 0.04, under: true, go: [2], every: 1e9 },
    { see: [0, 0, 13, 12.4], at: 0.62, clear: 0.4, turn: -0.12, go: [0], every: 1e9 },
    { see: [0.6, 0, 13.6, 12.4], at: 0.62, clear: 0.4, turn: -0.1, go: [1], every: 1e9 },
    { see: 'apart', at: 0.67, turn: 0.1, tilt: 0.14, apart: 1 },
    { see: 'free', go: [0], every: 1e9 },
  ],
  // the same object three times: scrolling slides the next style over the last one
  styles: [
    { see: [0.35, 2.9, 6.4, 4.6], at: 0.64, turn: -0.2, look: 0, go: [0], every: 4 },
    { see: [0.35, 2.9, 6.4, 4.6], at: 0.64, turn: 0, look: 1, go: [0], every: 4 },
    { see: [0.35, 2.9, 6.4, 4.6], at: 0.64, turn: 0.2, look: 2, go: [0], every: 4 },
  ],
};
