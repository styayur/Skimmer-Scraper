import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONTROLS, normalizeControls, shapeAxis } from '../../src/flight/controlSettings';
import { GamepadInputSource } from '../../src/flight/gamepad';
import { createFlightState, stepFlight } from '../../src/flight/flightModel';
import { resolveShield } from '../../src/game/shield';
import type { SurfaceProvider } from '../../src/world/worldTypes';

const wall: SurfaceProvider = { queryNearest: (p, radius) => Math.abs(p.x) <= radius
  ? { distance: Math.abs(p.x), point: { x: 0, y: p.y, z: p.z }, chunkId: 'wall', surfaceId: 'thin' } : null };

describe('flight controls and shield', () => {
  it('keeps forward motion on a glancing cavern hit and still repels a square hit', () => {
    const start = createFlightState({position:{x:3.45,y:20,z:0},speed:100,yaw:.4});
    const next = {...start,position:{x:3.12,y:20,z:-.76}};
    const impact = resolveShield(start,next,wall,true);
    expect(impact.impact).toBe(true);
    expect(impact.flight.position.x).toBeGreaterThan(3.26);
    expect(impact.flight.velocity.z).toBeLessThan(-55);
    expect(impact.flight.velocity.x).toBeGreaterThan(0);
    expect(impact.flight.velocity.x).toBeLessThan(resolveShield(start,next,wall).flight.velocity.x);
    const square = resolveShield(start,{...next,velocity:{x:-100,y:0,z:0}},wall,true);
    expect(square.flight.velocity.x).toBeGreaterThan(0);
  });
  it('keeps the full shield margin when a push-out touches a second face', () => {
    const gap: SurfaceProvider = {queryNearest: (p,r) => {
      const x = p.x > 3.33 ? 6.66 : 0;
      const d=Math.abs(p.x-x);
      return d>r ? null : {distance:d, point:{...p,x},chunkId:'corner',surfaceId:String(x)};
    }};
    const start=createFlightState({position:{x:3.3,y:20,z:0},speed:66,yaw:Math.PI/2});
    const result=resolveShield(start,{...start,position:{x:3.15,y:20,z:-.4}},gap);
    expect(result.impact).toBe(true);
    expect(gap.queryNearest(result.flight.position,5)!.distance).toBeGreaterThan(3.26);
    expect(result.flight.velocity.z).toBeGreaterThan(0);
  });

  it('sends bounded distinct Surface Flow pulses and tolerates rejected haptics', async () => {
    const playEffect = vi.fn().mockResolvedValue('complete');
    const pad = { connected: true, index: 0, id: 'test actuator', mapping: 'standard', axes: [], buttons: [],
      vibrationActuator: { playEffect } } as unknown as Gamepad;
    const source = new GamepadInputSource(() => [pad]);
    source.poll(DEFAULT_CONTROLS, () => {});
    for (const cue of ['capture', 'transfer', 'release', 'lost'] as const) source.surface(cue);
    const pulses = playEffect.mock.calls.map(call => call[1]);
    expect(new Set(pulses.map(pulse => JSON.stringify(pulse))).size).toBe(4);
    expect(pulses.every(pulse => pulse.duration <= 80 && pulse.strongMagnitude <= 0.18 && pulse.weakMagnitude <= 0.16)).toBe(true);
    source.surface('capture', true);
    expect(playEffect.mock.calls.at(-1)![1].strongMagnitude).toBeLessThan(pulses[0].strongMagnitude);
    playEffect.mockRejectedValueOnce(new Error('disconnected'));
    expect(() => source.surface('lost')).not.toThrow();
    await Promise.resolve();
  });
  it('removes stick drift, clamps values and supports precision curves', () => {
    expect(shapeAxis(0.1, 0.14, 1.4, 1)).toBe(0);
    expect(shapeAxis(0.4, 0.14, 2, 1)).toBeLessThan(0.2);
    expect(shapeAxis(NaN, 0.1, 1, 1)).toBe(0);
    expect(normalizeControls({ deadZone: 20, pitchAxis: -4 }).deadZone).toBe(0.4);
    expect(normalizeControls({ pitchAxis: -4 }).pitchAxis).toBe(0);
  });
  it('handles pad hotplug, button edges, disconnect and reconnect without stuck axes', () => {
    let pad: Gamepad | null = null;
    const source = new GamepadInputSource(() => [pad]);
    const actions: string[] = [];
    const poll = (): void => source.poll({ ...DEFAULT_CONTROLS }, action => actions.push(action));
    pad = { connected: true, index: 0, id: 'XInput', mapping: 'standard', axes: [0.7, -0.8, 0.1],
      buttons: Array.from({ length: 10 }, (_, i) => ({ pressed: i === 3, value: i === 7 ? 1 : 0 })) } as unknown as Gamepad;
    poll(); poll();
    expect(actions).toEqual(['camera']);
    expect(source.sample({ ...DEFAULT_CONTROLS }).pitch).toBeLessThan(0);
    expect(source.sample({ ...DEFAULT_CONTROLS }).boost).toBe(true);
    source.impact(); // no actuator
    const connected = pad;
    pad = null; poll(); expect(source.sample({ ...DEFAULT_CONTROLS }).roll).toBe(0);
    expect(source.device).toBe('Keyboard');
    pad = connected; poll();
    expect(source.device).toContain('Gamepad');
    expect(actions).toEqual(['camera','camera']);
  });
  it('uses neutral controls when an iframe denies gamepad access', () => {
    let reads = 0;
    const source = new GamepadInputSource(() => {
      reads++;
      throw new DOMException('Gamepad access denied', 'SecurityError');
    });
    const actions: string[] = [];
    for (let i = 0; i < 3; i++) source.poll(DEFAULT_CONTROLS, a => actions.push(a));
    expect(reads).toBe(1);
    expect(actions).toEqual([]);
    expect(source.sample(DEFAULT_CONTROLS)).toEqual({ pitch: 0, roll: 0, yaw: 0, boost: false });
  });
  it('requires a fresh pause button press after focus returns', () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const pad = { connected: true, index: 0, id: 'pad', mapping: 'standard', buttons, axes: [] } as unknown as Gamepad;
    const source = new GamepadInputSource(() => [pad]);
    const actions: string[] = [];
    const poll = () => source.poll(DEFAULT_CONTROLS, a => actions.push(a), true);
    poll();
    source.suspend();
    buttons[DEFAULT_CONTROLS.pauseButton].pressed = true;
    poll(); poll();
    expect(actions).toEqual([]);
    buttons[DEFAULT_CONTROLS.pauseButton].pressed = false;
    poll();
    buttons[DEFAULT_CONTROLS.pauseButton].pressed = true;
    poll();
    expect(actions).toEqual(['pause']);
  });
  it('supports remapped menu buttons and uses directional repeat only while navigating', () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const axes = [0, 0, 0, 0, 0.8];
    const pad = { connected: true, index: 0, id: 'Unmapped controller', mapping: '', buttons, axes } as unknown as Gamepad;
    const settings = normalizeControls({ confirmButton: 5, backButton: 6, menuButton: 10, rollAxis: 4 });
    const source = new GamepadInputSource(() => [pad]);
    const actions: string[] = [];
    const poll = (now: number, navigating = true): void => source.poll(settings, action => actions.push(action), navigating, now);
    poll(0, false);
    expect(actions).toEqual([]);
    buttons[5].pressed = true;
    poll(10);
    poll(100);
    poll(360);
    expect(actions).toEqual(['confirm', 'navigate-right', 'navigate-right']);
    axes[4] = 0;
    buttons[5].pressed = false;
    buttons[6].pressed = true;
    poll(400);
    buttons[6].pressed = false;
    buttons[10].pressed = true;
    poll(500, false);
    expect(actions.slice(3)).toEqual(['back', 'menu']);
  });
  it('recognizes Android OTG menu buttons and hat axes in Chrome', () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const axes = [0, 0, 0, -1, -1, 0, 0, 0, 0, 3.29];
    const pad = { connected: true, index: 0, id: 'Android Gamepad (Vendor: 2563 Product: 0526)',
      mapping: '', buttons, axes } as unknown as Gamepad;
    const source = new GamepadInputSource(() => [pad]);
    const actions: string[] = [];
    buttons[11].pressed = true;
    source.poll({ ...DEFAULT_CONTROLS }, action => actions.push(action));
    buttons[11].pressed = false;
    buttons[10].pressed = true;
    source.poll({ ...DEFAULT_CONTROLS }, action => actions.push(action), true);
    buttons[10].pressed = false;
    for (const angle of [-1, -3 / 7, 1 / 7, 5 / 7, 3.29]) {
      axes[9] = angle;
      source.poll({ ...DEFAULT_CONTROLS }, action => actions.push(action), true);
    }
    expect(actions).toEqual(['pause', 'menu', 'navigate-up', 'navigate-right', 'navigate-down', 'navigate-left']);
  });
  it.each([
    ['standard', 'Xbox', 4, -1], ['', 'Android Gamepad (Vendor: 2563 Product: 0526)', 6, -1],
    ['', 'Android Gamepad (Vendor: 2563 Product: 0526)', 5, 5],
  ] as const)('routes a physical glide edge for %s %s', (mapping,id,index,glideButton) => {
    const buttons = Array.from({length:17}, () => ({pressed:false,value:0}));
    buttons[index]!.pressed=true;
    const pad={connected:true,index:0,id,mapping,buttons,axes:[0,0,0]} as unknown as Gamepad;
    const input=new GamepadInputSource(()=>[pad]);
    const actions:string[]=[];
    const poll=(menu=false)=>input.poll({...DEFAULT_CONTROLS,glideButton},a=>actions.push(a),menu);
    poll(); // Already held on connection.
    buttons[index]!.pressed=false;poll();
    buttons[index]!.pressed=true;poll(true);poll();
    buttons[index]!.pressed=false;poll();
    buttons[index]!.pressed=true;poll();poll();
    expect(actions).toEqual(['glide']);
  });
  it('preserves classic limits while allowing a controlled full roll', () => {
    let classic = createFlightState({ position: { x: 0, y: 100, z: 0 }, yaw: 0 });
    let precision = classic;
    for (let i = 0; i < 240; i++) {
      const input = { pitch: 0, roll: 1, yaw: 0, boost: true };
      classic = stepFlight(classic, input, 1 / 120);
      precision = stepFlight(precision, input, 1 / 120, normalizeControls({ levelAssist: 0 }));
    }
    expect(classic.attitude.roll).toBe(1.36);
    expect(precision.attitude.roll).toBeLessThan(0);
    expect(Object.values(precision.position).every(Number.isFinite)).toBe(true);
  });
  it('sweeps across a zero-thickness wall at extreme speed and reflects outside', () => {
    const previous = createFlightState({ position: { x: -20, y: 40, z: 0 }, yaw: -Math.PI / 2, speed: 116 });
    const next = { ...previous, position: { x: 20, y: 40, z: 0 } };
    const hit = resolveShield(previous, next, wall);
    expect(hit.impact).toBe(true);
    expect(hit.flight.position.x).toBeLessThan(-3.2);
    expect(hit.flight.velocity.x).toBeLessThan(0);
    expect(hit.flight.speed).toBeLessThan(previous.speed);
    let state = hit.flight;
    for (let i = 0; i < 120; i++) state = resolveShield(state, stepFlight(state, { pitch: 0, roll: 0, yaw: 0, boost: false }, 1 / 120), wall).flight;
    expect(state.position.x).toBeLessThan(-3.2);
  });
  it('ejects initial shallow penetration and is inert away from solids', () => {
    const previous = createFlightState({ position: { x: -0.5, y: 40, z: 0 }, yaw: 0 });
    const contact = resolveShield(previous, previous, wall);
    expect(contact.flight.position.x).toBeLessThan(-3.2);
    const safe = createFlightState({ position: { x: -20, y: 40, z: 0 }, yaw: 0 });
    expect(resolveShield(safe, safe, wall).flight).toBe(safe);
  });
  it('does not push a glancing impact into the opposite corridor wall', () => {
    const corridor: SurfaceProvider = { queryNearest: (p, radius) => {
      const x = p.x < 0 ? -3.4 : 3.4;
      const gap = Math.abs(x - p.x);
      return gap <= radius ? { distance: gap, point: { x, y: p.y, z: p.z }, chunkId: 'corridor', surfaceId: String(x) } : null;
    } };
    const previous = createFlightState({ position: { x: 0, y: 40, z: 0 }, yaw: -0.3 });
    const next = { ...previous, position: { x: 0.7, y: 40, z: -4 } };
    const result = resolveShield(previous, next, corridor);
    expect(corridor.queryNearest(result.flight.position, 5)!.distance).toBeGreaterThan(3.2);
  });
});
