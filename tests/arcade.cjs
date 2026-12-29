// Run from the repository root with node tests/arcade.cjs
const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
function test(id, checks) {
  const node = { addEventListener() {} };
  const sandbox = {
    cabinetPrompt() {},
    setControl(button, text) {
      button.textContent = text;
    },
    assert,
    console,
    machine: { id },
    matchMedia: () => ({ matches: false }),
    fitCabinet: (cb) => cb(1100),

    document: {
      getElementById: () => node,
      querySelector: () => node,
      querySelectorAll: () => [],
      addEventListener() {},
    },
    window: node,
    ArcadeStore: { getItem() {}, setItem() {} },
    Image: class {},
    performance,
    requestAnimationFrame() {},
  };
  node.getContext = () => ({});
  vm.createContext(sandbox);
  if (id === "flappy") {
    node.height = 640;
    sandbox.ArcadeStore.getItem = (key) =>
      key.endsWith("-mute") ? "1" : null;
    // Exercise the closure in the test VM without publishing hooks in the game.
    const source = fs.readFileSync("js/flappy.js", "utf8");
    vm.runInContext(
      source.slice(0, source.lastIndexOf("}")) + checks + "})();",
      sandbox,
    );
    console.log(id, "passed");
    return;
  }
  delete sandbox.fitCabinet;
  for (const file of ["engine", id])
    vm.runInContext(fs.readFileSync("js/" + file + ".js", "utf8"), sandbox);
  vm.runInContext(checks, sandbox);
  console.log(id, "passed");
}
test(
  "flappy",
  `
const heights=[]
for(const hz of [30,60,90,120]){
 resetRun()
 state.mode='ready'
 flap()
 for(let n=0;n<hz/2;n++)update(1/hz)
 heights.push(state.birdY)
}
assert.ok(Math.max(...heights)-Math.min(...heights)<.001)
resetRun()
state.mode='ready'
flap();update(1/60)
assert.ok(state.obstacles[0].x-BIRD_X>350)
assert.equal(state.obstacles[1].x-state.obstacles[0].x,SPACING)
state.nextGate=2000
for(let i=1;i<=3;i++){
 const gate={x:BIRD_X-31,w:62,gapY:state.birdY-GAP/2}
 state.obstacles=[gate]
 update(0)
 assert.equal(state.mode,'play')
 gate.x=BIRD_X-63
 update(0);update(0)
 assert.equal(state.score,i)
}
state.obstacles=[{x:BIRD_X,w:62,gapY:state.birdY+30}]
update(0)
assert.equal(state.mode,'dead')
`,
);
test(
  "pinball",
  `
// Each ramp must be reachable from a bat and exit on the playfield.
restartGame()
const rider=ball(106,390,0,-510)
for(let route of ramps){
 Object.assign(rider,{x:route.samples[0].x,y:390,vx:0,vy:-510})
 for(let i=0;i<6;i++)tick(1/120)
 assert.equal(rider.ride.route,route)
 for(let i=0;i<240&&rider.ride;i++)tick(1/120)
 assert.equal(rider.ride,null)
 assert.ok(rider.x>10&&rider.x<370)
}
assert.equal(score,1750)
assert.equal(completed,0)
let hits=[0,0]
for(let sign of [-1,1]){
for(let d=3;d<79;d+=2){
 restartGame();ball(190+sign*(95-d),546+d*.4-21,0,150)
 press(1,sign===-1?'left':'right')
 for(let i=0;i<130&&balls.length;i++){
 tick(1/120)
 if(balls[0]?.ride){hits[ramps.indexOf(balls[0].ride.route)]++;break}
 }
}
}
assert.ok(hits.every(n=>n>0))
for(let hold=0;hold<=94;hold++){
 restartGame();press(1,'action')
 for(let i=0;i<hold;i++)tick(1/120)
 held.clear()
 let high=640
 for(let i=0;i<7200&&lives===3;i++){
 tick(1/120)
 if(balls.length)high=Math.min(high,balls[0].y)
 }
 assert.ok(high<110,'plunger clears lane')
 assert.equal(lives,2,'unattended ball drains at charge '+hold)
}
restartGame()
let b=ball(0,0,0,0)
for(const x of stops){
 Object.assign(b,{x,y:102,vx:0,vy:180})
 tick(1/120)
}
assert.equal(balls.length,3)
assert.ok(score>=1400)
restartGame()
b=ball(0,0,0,0)
for(let p of bumpers){
 Object.assign(b,{x:p.x,y:p.y+p.r+8,vx:0,vy:-80})
 tick(1/120)
}
assert.equal(multiplier,2)
saveTime=2;b.y=680;tick(1/120)
assert.equal(lives,3);assert.equal(saveTime,0)
balls[0].y=680;tick(1/120)
assert.equal(lives,2);assert.equal(multiplier,1)
for(const side of sides){
 restartGame()
 b=ball(190+side*46,545,0,180)
 press(1,side===-1?'left':'right');held.clear()
 for(let i=0;i<10;i++)tick(1/120)
 assert.ok(b.vy<0)
}
restartGame()
press(1,'action');togglePause();togglePause();tick(1/120)
assert.ok(!charging&&!balls.length)
`,
);
test(
  "breaker",
  `
launch('action')
for(let kind of 'WSM')drops.push({kind,x:paddle,y:566})
tick(1/120)
assert.equal(balls.length,2);assert.ok(wide>0&&slow>0)
balls=[{x:paddle,y:565,vx:0,vy:300}];tick(1/120);assert.ok(balls[0].vy<0)
bricks=[{x:100,y:100}];balls=[{x:120,y:133,vx:0,vy:-300}];tick(1/120)
assert.equal(level,2);assert.ok(score>=250)
restartGame()
bricks=[100,200,300].map(x=>({x,y:100,w:46,hp:x===100?2:1}))
for(let x of [120,120,220]){
 balls=[{x,y:133,vx:0,vy:-300}];tick(1/120)
}
assert.equal(chain,2);assert.equal(score,30)
`,
);
test(
  "invaders",
  `
press(1,'action');tick(1/120);held.clear();assert.ok(shots.length)
let w=covers[0],n=covers.length
shots=[{x:w.x+4,y:w.y+2,v:100}];tick(1/120);assert.equal(covers.length,n-1)
saucer=200;shots=[{x:200,y:83,v:-100}];tick(1/120);assert.equal(score,150);assert.equal(twin,10)
fleet=[{x:200,y:140}];shots=[{x:200,y:140,v:-100}];tick(1/120);assert.equal(level,2)
let target=fleet[0]
assert.equal(target.hp,2)
press(1,'left')
for(let i=0;i<2;i++){
 shots=[{x:target.x,y:target.y,v:-200}];tick(1/120)
 assert.equal(fleet.includes(target),i===0)
}
`,
);
