// Run from the repository root with node tests/arcade.cjs
const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
function test(id, checks) {
  const node = { addEventListener() {} };
  const sandbox = {
    assert,
    console,
    machine: { id },
    document: {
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
`,
);
test(
  "invaders",
  `
press(1,'action');tick(1/120);held.clear();assert.ok(shots.length)
let w=covers[0],n=covers.length
shots=[{x:w.x+4,y:w.y+2,v:100}];tick(1/120);assert.equal(covers.length,n-1)
saucer=200;shots=[{x:200,y:83,v:-100}];tick(1/120);assert.equal(score,150)
fleet=[{x:200,y:140}];shots=[{x:200,y:140,v:-100}];tick(1/120);assert.equal(level,2)
`,
);
