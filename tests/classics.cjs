// Run with node tests/classics.cjs. Keep rules under test independent of layout.
const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
function test(id, checks) {
  const el = () => ({
    dataset: {},
    style: { setProperty() {} },
    setAttribute() {},
    classList: { add() {}, toggle() {} },
    append() {},
    replaceChildren() {},
  });
  const context = {
    assert,
    console,
    reset() {},
    board: el(),
    view: { clientHeight: 650, clientWidth: 900 },
    document: { createElement: el },
    action: (text, onclick) => ({ ...el(), onclick }),
    start() {
      context.started = true;
    },
    sound() {},
    metric() {},
    statusLine() {},
    settingIndex: () => context.level,
    finish(title, win) {
      context.finished = true;
      context.won = win;
    },
    bootClassic() {},
    clearTimeout() {},
    setTimeout() {},
    matchMedia: () => ({ matches: true }),
    touchControls: { matches: false, addEventListener() {} },
    level: 0,
    started: false,
    finished: false,
    paused: false,
    logoPath: "",
  };
  const common = fs.readFileSync("js/classic.js", "utf8");
  const source = common.slice(
    common.indexOf("function shuffle"),
    common.indexOf("function sound"),
  );
  vm.runInNewContext(
    source + fs.readFileSync("js/" + id + ".js", "utf8") + "\n" + checks,
    context,
    { filename: id },
  );
  console.log(id, "passed");
}
test(
  "solitaire",
  `
deal()
assert.equal(new Set([...stock,...piles.flat()]).size,52)
assert.equal(stock.length,24)
assert.deepEqual(hidden,[0,1,2,3,4,5,6])
drawStock();assert.equal(piles[7].length,1)
undo.onclick();assert.equal(stock.length,24)
level=1
const order=stock.slice()
for(let i=0;i<8;i++)drawStock()
assert.equal(stock.length,0)
drawStock();assert.deepEqual(stock,order)
piles=Array.from({length:12},()=>[]);hidden.fill(0)
piles[0]=[7,19,5];piles[1]=[21];piles[2]=[8]
assert.ok(!canMove({i:0,j:0},2))
assert.ok(!canMove({i:0,j:0},3))
assert.ok(move({i:0,j:0},1));assert.equal(piles[1].length,4)
piles[0]=[25,0];hidden[0]=1
assert.ok(!canMove({i:0,j:0},3))
assert.ok(!canMove({i:0,j:1},9))
assert.ok(move({i:0,j:1},8));assert.equal(hidden[0],0)
assert.ok(move({i:0,j:0},3))
stock=[];piles=Array.from({length:12},()=>[])
for(let i=0;i<4;i++){piles[8+i]=Array.from({length:12},(_,j)=>i*13+j);piles[i]=[i*13+12]}
auto.onclick();assert.ok(won);assert.equal(piles.slice(8).flat().length,52)
`,
);
test(
  "minesweeper",
  `
for(level=0;level<3;level++){
 for(let idx of [0,40]){
 started=finished=false;resetMines()
 uncover(idx,true);assert.equal(flags,1);assert.ok(!started)
 uncover(idx,true);uncover(idx,false)
 assert.equal(field.filter(c=>c.bomb).length,count)
 assert.equal(field[idx].n,0);assert.ok(field[idx].open)
 for(let j of around(idx))assert.ok(field[j].open)
 field.forEach((c,i)=>assert.equal(c.n,around(i).filter(j=>field[j].bomb).length))
 uncover(field.findIndex(c=>c.bomb),false);assert.ok(finished&&!won)
 }
}
level=0;started=finished=false;resetMines();uncover(0,false)
field.forEach((c,i)=>{if(!c.bomb&&!c.open)uncover(i,false)})
assert.ok(won);assert.equal(flags,10)
`,
);
test(
  "mahjong",
  `
assert.equal(all.length,144)
for(let i=0;i<100;i++){
 newTurtle()
 assert.equal(solution.length,72)
 const live=new Set(all)
 for(const [a,b] of solution){
 assert.ok(free(a,live)&&free(b,live))
 assert.equal(faces[a],faces[b]);live.delete(a);live.delete(b)
 }
 assert.equal(live.size,0)
}
const order=solution.slice()
pick(order[0][0]);pick(order[0][1]);assert.equal(active().length,142)
undo.onclick();assert.equal(active().length,144)
for(const [a,b] of order){pick(a);pick(b)}
assert.ok(won);assert.equal(active().length,0)
`,
);
test(
  "checkers",
  `
assert.equal(legal(initial(),1).length,7)
let pos=Array(64).fill(0)
pos[42]=pos[46]=1;pos[35]=pos[21]=-1
let legalMoves=legal(pos,1)
assert.equal(legalMoves.length,1);let m=legalMoves[0]
pos=apply(pos,m);assert.equal(continuation(pos,m),28)
m=legal(pos,1,28)[0];assert.equal(m.to,14);assert.equal(m.take,21)
pos=apply(pos,m);assert.equal(legal(pos,-1).length,0)
pos.fill(0);pos[17]=1;pos[10]=pos[12]=-1
m=legal(pos,1)[0];pos=apply(pos,m)
assert.equal(pos[3],2);assert.equal(continuation(pos,m),null)
assert.equal(legal(pos,1)[0].to,21)
for(let difficulty=0;difficulty<3;difficulty++){
 const board=initial(),moves=legal(board,-1)
 assert.ok(moves.includes(computerMove(board,moves,difficulty)))
}
level=3;begin();position=Array(64).fill(0);position[42]=1;position[35]=-1
play(legal(position,1)[0]);assert.ok(finished&&won)
`,
);
