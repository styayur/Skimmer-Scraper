import type { Vec3 } from '../core/math';
import type { FlightState } from '../flight/flightModel';

// Neighbours deliberately alternate enclosed and open horizons. The high
// line advances four places, so either route alone reaches all nine skies.
export const orbit = [
  'city',
  'silk-expanse',
  'luminous-subterra',
  'celestial-archipelago',
  'vertical-core',
  'verdant-abyss',
  'worldforge',
  'kinetic-city',
  'dragonspine',
] as const;
export type Sky = (typeof orbit)[number];
export const skyColors: Record<Sky, number> = {
  city: 0xff779f,
  'silk-expanse': 0xc19aff,
  'luminous-subterra': 0x4df8ea,
  'celestial-archipelago': 0xffd783,
  'vertical-core': 0xff8859,
  'verdant-abyss': 0x75ff9e,
  worldforge: 0xffad64,
  'kinetic-city': 0x75d7ff,
  dragonspine: 0xff7850,
};
export interface Aperture {
  center: Vec3;
  radius: number;
}
export interface Passage {
  normal: Vec3;
  mouth: Aperture;
  notes: Aperture[];
  struck: number;
  passed: number;
  destination: Sky;
  armed: boolean;
  age: number;
}

function depth(p: Vec3, center: Vec3, normal: Vec3) {
  return (p.x - center.x) * normal.x + (p.y - center.y) * normal.y + (p.z - center.z) * normal.z;
}

// Test the swept nose path against a disk. No touch from behind, parallel
// glances, frame-rate dependent point hits or triggers on the return leg.
export function through(a: Vec3, b: Vec3, disk: Aperture, normal: Vec3) {
  const before = depth(a, disk.center, normal),
    after = depth(b, disk.center, normal);
  if (before >= 0 || after < 0) return false;
  const t = before / (before - after);
  return (
    Math.hypot(
      a.x + (b.x - a.x) * t - disk.center.x,
      a.y + (b.y - a.y) * t - disk.center.y,
      a.z + (b.z - a.z) * t - disk.center.z,
    ) <= disk.radius
  );
}

const neighbour = (home: Sky, offset: number) => orbit[(orbit.indexOf(home) + offset) % orbit.length]!;

// A flight creates one fixed constellation at a time. New ones are laid out
// in *world space* along the course taken after the previous encounter.
export class Interworld {
  public automatic = true;
  public gate: Passage | null = null;
  public sky: Sky | null = null;
  public crossings = 0;
  public chords = 0;
  public resonance = 0;
  private serial = 0;
  private interval = 0;

  public enter(sky: Sky | null, continuation = false) {
    this.sky = sky;
    this.gate = null;
    this.serial = 0;
    this.interval = 0;
    if (continuation) this.crossings++;
    else this.crossings = this.chords = this.resonance = 0;
  }

  public toggle(flight: FlightState) {
    if (!this.sky) return false;
    if (!this.gate) this.place(flight);
    const gate = this.gate!;
    gate.armed = !gate.armed;
    return true;
  }

  private place(flight: FlightState) {
    const sky = this.sky!;
    const {
      position: p,
      attitude: { yaw, pitch },
    } = flight;
    const first = this.serial++ === 0;
    const angle = first ? pitch : Math.max(-0.55, Math.min(0.55, pitch));
    const f = { x: -Math.sin(yaw) * Math.cos(angle), y: Math.sin(angle), z: -Math.cos(yaw) * Math.cos(angle) };
    const layout = (this.serial + orbit.indexOf(sky)) % 4;
    const spacing = first
      ? sky === 'dragonspine' || sky === 'kinetic-city'
        ? 216
        : sky === 'verdant-abyss'
          ? 258
          : sky === 'city'
            ? 345
            : 310
      : 315 + layout * 41;
    const sign = layout % 2 ? 1 : -1;
    const point = (t: number, side: number, up: number, radius: number) => ({
      radius,
      center: {
        x: p.x + f.x * t * spacing + Math.cos(yaw) * side,
        y: p.y + f.y * t * spacing + up,
        z: p.z + f.z * t * spacing - Math.sin(yaw) * side,
      },
    });
    const drift = first ? 0 : sign * (14 + 9 * layout);
    this.gate = {
      age: 0,
      armed: false,
      normal: f,
      passed: 0,
      struck: 0,
      destination: neighbour(sky, first ? 1 : [2, 8, 3, 1][layout]!),
      mouth: point(1, drift, first ? 4 : 12, first ? 15 : 21),
      notes: [
        point(0.29, first ? sign * 1.8 : -drift * 0.14, 1, 5),
        point(0.51, first ? -sign * 2.2 : drift * 0.22, first ? 3 : 6 + layout, 5),
        point(0.73, first ? sign * 2 : drift * 0.74, first ? 8 : 13 + layout, 5),
      ],
    };
  }

  public step(from: Vec3, flight: FlightState, dt: number): 'note' | 'chord' | 'cross' | 'miss' | null {
    this.resonance = Math.max(0, this.resonance - dt);
    if (!this.sky) return null;
    if (!this.gate) {
      if (!this.automatic) return null;
      this.interval -= dt;
      if (this.interval > 0) return null;
      this.place(flight);
    }
    const g = this.gate!,
      p = flight.position;
    g.age += dt;
    const distance = depth(p, g.mouth.center, g.normal);
    if (distance >= 0 || distance < -650 || g.age > 15) {
      if (g.armed && through(from, p, g.mouth, g.normal)) return 'cross';
      this.gate = null;
      this.interval = 5 + ((this.serial * 7) % 9);
      return 'miss';
    }
    const note = g.notes[g.passed];
    if (note && depth(p, note.center, g.normal) >= 0) {
      g.passed++;
      if (through(from, p, note, g.normal)) {
        if (++g.struck === 3) {
          g.destination = neighbour(this.sky, 4);
          this.chords++;
          this.resonance = 12;
          return 'chord';
        }
        return 'note';
      }
    }
    return null;
  }
}
