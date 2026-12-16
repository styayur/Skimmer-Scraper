import { expect, it } from 'vitest';
import { createFlightState } from '../../src/flight/flightModel';
import { Interworld, orbit, through } from '../../src/game/interworld';

const point = (z: number, x = 0, y = 0) => ({ x, y, z });
const flight = () => createFlightState({ position: point(0), yaw: 0 });

it('only forward disk intersections cross, including between samples', () => {
  const hit = (a: number, b: number, x = 0) =>
    through(point(a, x), point(b, x), { center: point(0), radius: 5 }, point(-1));
  expect(hit(20, -30, 4)).toBe(true);
  expect(hit(20, -30, 6)).toBe(false);
  expect(hit(-4, 1)).toBe(false);
  expect(hit(0, -10)).toBe(false);
});

it('both lines connect the nine skies and opening the next gate needs fresh intent', () => {
  for (const high of [false, true]) {
    const trip = new Interworld();
    trip.enter('city');
    const seen = new Set();
    for (let n = 0; n < 9; n++) {
      const s = flight();
      seen.add(trip.sky);
      expect(trip.gate).toBeNull();
      expect(trip.toggle(s)).toBe(true);
      const g = trip.gate!;
      if (high)
        for (const note of g.notes) {
          const from = s.position;
          s.position = point(note.center.z - 1, note.center.x, note.center.y);
          trip.step(from, s, 0.05);
        }
      const from = s.position;
      s.position = point(g.mouth.center.z - 1);
      expect(trip.step(from, s, 0.05)).toBe('cross');
      expect(g.destination).toBe(orbit[(orbit.indexOf(trip.sky!) + (high ? 4 : 1)) % 9]);
      trip.enter(g.destination, true);
    }
    expect(seen.size).toBe(9);
    expect(trip.sky).toBe('city');
    expect(trip.chords).toBe(high ? 9 : 0);
  }
});

it('ignores a closed ring even at full speed and respects manual discovery', () => {
  const trip = new Interworld(),
    s = flight();
  trip.enter('city');
  trip.automatic = false;
  trip.step(s.position, s, 5);
  expect(trip.gate).toBeNull();
  trip.toggle(s);
  trip.toggle(s);
  s.position = point(-350);
  expect(trip.step(point(-340), s, 0.1)).toBe('miss');
  expect(trip.crossings).toBe(0);
  trip.enter(null);
  expect(trip.toggle(s)).toBe(false);
});
