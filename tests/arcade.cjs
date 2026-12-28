// Run from the repository root with node tests/arcade.cjs
const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
function test(id, checks) {
  const node = { addEventListener() {} };
  const sandbox = {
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
    localStorage: { getItem() {}, setItem() {} },
    Image: class {},
    performance,
    requestAnimationFrame() {},
  };
  node.getContext = () => ({});
  vm.createContext(sandbox);
  if (id === "flappy") {
    node.height = 640;
    sandbox.localStorage.getItem = (key) => key.endsWith("-mute") ? "1" : null;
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
  vm.runInContext(
    fs.readFileSync("assets/vendor/matter.min.js", "utf8"),
    sandbox,
  );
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
// Hit each mouth from below, traverse the elevated track, and rejoin
// the main physics world on the opposite side. The second ramp pays more.
restartGame()
ball(88,390,0,-8)
const rider=balls[0]
for(let route of tracks){
 Body.setPosition(rider,{x:route.points[0].x,y:390})
 Body.setVelocity(rider,{x:0,y:-8})
 for(let i=0;i<6;i++)tick(1/120)
 assert.equal(rider.ride.route,route)
 assert.ok(!Composite.allBodies(engine.world).includes(rider))
 for(let i=0;i<220&&rider.ride;i++)tick(1/120)
 assert.equal(rider.ride,null)
 assert.ok(Composite.allBodies(engine.world).includes(rider))
 assert.ok((rider.position.x-190)*route.side<0)
}
assert.equal(score,1750)
assert.equal(orbitMask,0)
let hits=[0,0]
for(let sign of [-1,1]){
for(let d=3;d<79;d+=2){
 restartGame();ball(190+sign*(94-d),548+d*.38-20,0,3)
 press(1,sign===-1?'left':'right')
 for(let i=0;i<130&&balls.length;i++){
 tick(1/120)
 if(balls[0]?.ride){hits[tracks.indexOf(balls[0].ride.route)]++;break}
 }
}
}
assert.ok(hits.every(count=>count>0))
for(let hold=1;hold<=76;hold++){
 restartGame();press(1,'action')
 for(let i=0;i<hold;i++)game.tick(1/120)
 held.clear()
 let high=640
 for(let i=0;i<6000&&lives===3;i++){
 game.tick(1/120)
 if(balls.length)high=Math.min(high,balls[0].position.y)
 }
 assert.ok(high<130,'plunger clears lane '+hold+' '+high+' '+lives)
 assert.equal(lives,2,'unattended ball drains')
}
restartGame()
for(let lamp of lamps){
 if(!balls.length)ball(lamp.x,124,0,0)
 Body.setPosition(balls[0],{x:lamp.x,y:124});tick(1/120)
}
assert.equal(balls.length,3)
assert.ok(score>=1400)
restartGame()
ball(0,0,0,0)
for(let p of bumpers){
 Body.setPosition(balls[0],{x:p.x,y:p.y+p.r+10})
 Body.setVelocity(balls[0],{x:0,y:-2})
 tick(1/120)
}
assert.equal(multiplier,2)
Body.setPosition(balls[0],{x:200,y:680})
tick(1/120);assert.equal(multiplier,1)
for(let sign of [-1,1]){
 restartGame();ball(190+sign*46,551,0,2)
 press(1,sign===-1?'left':'right')
 for(let i=0;i<10;i++)tick(1/120)
 assert.ok(balls[0].velocity.y<0)
}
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
