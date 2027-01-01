import {strict as assert} from 'node:assert';
import test from 'node:test';
import {flightDeadline} from './flight-recording.mjs';

test('a forward-moving 20 second loop can outlast 90 wall seconds',()=>{
  const check=flightDeadline(20);
  for(let step=0;step<=40;step++)
    assert.equal(check(step*3000,step*.5,{x:0,y:220,z:-step*31}),undefined);
});
test('a stopped clock or a hovering position exhausts the idle budget',()=>{
  const p={x:0,y:30,z:60};
  for(const moved of [true,false]){
    const check=flightDeadline(20);
    check(0,.1,p);
    check(30000,moved?.1:1,moved?{...p,z:0}:p);
    assert.match(check(35001,moved?.1:2,{...p,z:-10}),/no flight progress/);
  }
});
test('a trickle of progress, bad coordinates and time reversal remain failures',()=>{
  const p={x:0,y:30,z:0},check=flightDeadline(20);
  check(0,.1,p);
  check(30000,.3,{...p,z:-8});
  check(60000,.6,{...p,z:-16});
  assert.match(check(67000,.7,{...p,z:-22}),/minimum sustained/);
  assert.match(check(67000,.3,p),/invalid/);
  assert.match(check(67000,.7,{...p,x:Infinity}),/invalid/);
});

test('separate shader preparation from motion and keep both bounded',()=>{
  const p={x:0,y:30,z:0},check=flightDeadline(20);
  assert.equal(check(40000,0,p),undefined);
  assert.match(check(60001,0,p),/no running frame/);
  const late=flightDeadline(20);
  assert.equal(late(39000,.1,p),undefined);
  assert.equal(late(43000,.4,{...p,z:20}),undefined);
  assert.match(late(79000,.4,p),/no flight progress/);
});
