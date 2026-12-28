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
    sandbox.localStorage.getItem = () => "1";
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
flap();update(1/60)
assert.ok(state.obstacles[0].x-BIRD_X>500)
state.nextGate=2000
for(let i=0;i<3;i++){
 state.obstacles=[{x:BIRD_X-35,w:70,gapY:state.birdY-GAP/2}]
 update(0)
}
assert.equal(shield,true)
state.obstacles=[{x:BIRD_X,w:70,gapY:state.birdY+30}]
update(0);update(0)
assert.equal(shield,false)
assert.equal(state.mode,'play')
state.obstacles=[{x:BIRD_X,w:70,gapY:state.birdY+30}]
update(0)
assert.equal(state.mode,'dead')
`,
);
test(
  "pinball",
  `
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
 Body.setPosition(balls[0],{x:p.x,y:p.y+39})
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
