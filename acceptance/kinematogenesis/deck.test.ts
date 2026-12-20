import {expect,it} from 'vitest';
import {createFlightState,NEUTRAL_INPUT,stepFlight} from '../../src/flight/flightModel';
import {DeckFlight,loadMigrationDeck} from '../../src/world/migrationDeck';

it('retires dynamic geometry, sweep coverage and flight commands with the deck',async()=>{
  const deck=await loadMigrationDeck();
  const flight=createFlightState(deck.getDefaultSpawn());
  const free=stepFlight(flight,NEUTRAL_INPUT,1/120);
  const clear=()=>deck.glideChordClear(flight.position,free.position,3.26,0,1/120);
  expect(clear()).toBe(true);
  expect(deck.getDynamicSnapshot()).toHaveLength(6);
  deck.dispose();
  deck.dispose();
  expect(deck.disposedGeometryCount).toBe(6);
  expect(deck.root.children).toHaveLength(0);
  expect.soft(deck.getDynamicSnapshot()).toHaveLength(0);
  expect.soft(clear()).toBe(false);
  expect.soft(deck.fly(flight,free,true)).toBeNull();
});

it('bounds known coverage to the exchange lifetime and reserves the last second',async()=>{
  const deck=await loadMigrationDeck();
  try{
    const flight=createFlightState(deck.getDefaultSpawn());
    const free=stepFlight(flight,NEUTRAL_INPUT,1/120);
    for(let i=0;i<7080;i++)deck.stepMotion(1/120);
    expect(deck.fly(flight,free,true)).toBeNull();
    expect(deck.glideChordClear(flight.position,free.position,3.26,.5,1)).toBe(false);
    deck.resetMotion();
    expect(deck.fly(flight,free,true)).not.toBeNull();
  }finally{deck.dispose()}
});

it('rejects invalid axes, changed configuration and diverging flight data',()=>{
  const tape=new DeckFlight();
  const flight=createFlightState({position:{x:0,y:6,z:-70},yaw:Math.PI,speed:68});
  const glide={phase:'FLIGHT' as const,time:0};
  let text='';
  const store={getItem:()=>text,setItem:(_:string,v:string)=>{text=v}} as Storage;
  tape.reset(['precision']);
  tape.commit(NEUTRAL_INPUT,false,flight,glide,0);
  tape.save(store);
  const saved=JSON.parse(text);
  tape.reset(['classic']);
  expect(()=>tape.read(store)).toThrow('Incompatible flight');
  tape.reset(['precision']);
  saved.frames[0].input.roll=1.01;
  text=JSON.stringify(saved);
  expect(()=>tape.read(store)).toThrow('Invalid input');
  saved.frames[0].input.roll=0;
  saved.frames[0].result='forged';
  text=JSON.stringify(saved);
  tape.play(tape.read(store));
  expect(tape.commit(NEUTRAL_INPUT,false,flight,glide,0)).toBe('mismatch');
});
