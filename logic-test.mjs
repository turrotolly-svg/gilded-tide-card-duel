// Logic self-check for Gilded Tide: runs the game's own script with a
// stub module object (no DOM), then exercises combat math and a full run.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'game', 'index.html'), 'utf8');
const match = html.match(/<script>([\s\S]*)<\/script>/);
if (!match) { console.error('FAIL no script block'); process.exit(1); }
const sandbox = { module: { exports: {} }, console };
vm.createContext(sandbox);
vm.runInContext(match[1], sandbox);
const G = sandbox.module.exports;

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name); }
}

// 1. No network references in the game file.
check('offline: no http/https/fetch references',
  !/https?:\/\/|fetch\(|XMLHttpRequest|WebSocket/.test(html));

// 2. Card pool and starter deck integrity.
check('card pool has 12 cards', Object.keys(G.CARDS).length === 12);
check('starter deck has 15 known cards',
  G.STARTER.length === 15 && G.STARTER.every((id) => G.CARDS[id]));
check('three tides with rising HP',
  G.ENEMIES.length === 3 && G.ENEMIES[0].hp < G.ENEMIES[1].hp && G.ENEMIES[1].hp < G.ENEMIES[2].hp);

// 3. Stage start: hand, energy, intent.
const g = G.newGame(42);
G.startStage(g, 0);
check('opening hand is 5 cards', g.hand.length === 5);
check('stage 1 energy is 3', g.energy === 3 && g.maxEnergy === 3);
check('first intent is an attack', G.currentIntent(g).kind === 'attack');

// 4. Energy gate: unaffordable card is refused, hand unchanged.
g.hand = ['broadside']; g.energy = 1;
const before = g.hand.length;
const refused = G.playCard(g, 0);
check('unaffordable card refused', refused.ok === false && g.hand.length === before && g.energy === 1);

// 5. Attack math with power + vulnerable (7+2=9, x1.5 floor = 13).
g.hand = ['strike']; g.energy = 3; g.hero.power = 2;
g.enemy.hp = 26; g.enemy.block = 0; g.enemy.vuln = 2;
G.playCard(g, 0);
check('strike with power+vuln deals 13', g.enemy.hp === 13);

// 6. Block absorbs enemy damage; perfect block bonus.
g.hand = []; g.hero.hp = 20; g.hero.block = 8; g.intentIdx = 0; // attack 6
const scoreBefore = g.score;
G.endTurn(g);
check('perfect block: no HP lost, +60 score', g.hero.hp === 20 && g.score === scoreBefore + 60 && g.perfectBlocks === 1);

// 7. Unblocked heavy blow hurts.
g.hand = []; g.hero.block = 0; g.intentIdx = 3; // heavy 11
G.endTurn(g);
check('unblocked heavy blow deals 11', g.hero.hp === 9);

// 8. Draw pile reshuffles discard.
g.drawPile = []; g.discard = ['strike', 'guard', 'mend']; g.hand = [];
G.drawCards(g, 2);
check('discard reshuffles into draw pile', g.hand.length === 2 && g.drawPile.length === 1);

// 9. Stage clear heals and advances screen.
const g2 = G.newGame(7);
G.startStage(g2, 0);
g2.hero.hp = 20; g2.enemy.hp = 3; g2.hand = ['strike']; g2.energy = 3;
G.playCard(g2, 0);
check('stage clear screen + heal 8', g2.screen === 'stage-clear' && g2.hero.hp === 28);
G.startStage(g2, 1);
check('stage 2 energy grows to 4', g2.maxEnergy === 4 && g2.screen === 'battle');

// 10. Defeat path.
g2.hand = []; g2.hero.hp = 5; g2.hero.block = 0; g2.intentIdx = 0; // attack 8
G.endTurn(g2);
check('defeat when HP hits 0', g2.screen === 'defeat' && g2.hero.hp === 0);

// 11. Greedy bot plays a full run to victory (seeded, deterministic).
function greedyRun(seed) {
  const game = G.newGame(seed);
  G.startStage(game, 0);
  let guard = 0;
  while (game.screen !== 'victory' && game.screen !== 'defeat' && guard++ < 400) {
    if (game.screen === 'stage-clear') { G.startStage(game, game.stage + 1); continue; }
    // Play affordable cards: guard first if a big hit is coming, else attacks.
    let acted = true;
    while (acted && game.screen === 'battle') {
      acted = false;
      const intent = G.currentIntent(game);
      const incoming = (intent.kind === 'attack' || intent.kind === 'heavy') ? intent.n : 0;
      let best = -1, bestScore = -1;
      game.hand.forEach((id, i) => {
        const c = G.CARDS[id];
        if (c.cost > game.energy) return;
        let s = (c.dmg || 0) * 2 + (c.vuln || 0) * 3 + (c.power || 0) * 6 + (c.draw || 0) * 4 + (c.energy || 0) * 5;
        if (incoming > game.hero.block) s += (c.block || 0) * 2.2;
        if (game.hero.hp < 16) s += (c.heal || 0) * 2.5;
        if (s > bestScore) { bestScore = s; best = i; }
      });
      if (best >= 0 && bestScore > 0) { G.playCard(game, best); acted = true; }
    }
    if (game.screen === 'battle') G.endTurn(game);
  }
  return game;
}
const run = greedyRun(42);
console.log('bot run: ' + run.screen + ' stage ' + (run.stage + 1) + ' hp ' + run.hero.hp + ' score ' + run.score);
check('greedy bot wins all 3 tides', run.screen === 'victory');

// 12. Determinism: same seed, same opening hand.
const a = G.newGame(99); G.startStage(a, 0);
const b = G.newGame(99); G.startStage(b, 0);
check('seeded shuffle is deterministic', JSON.stringify(a.hand) === JSON.stringify(b.hand));

// 13. Every card is playable in principle (cost within max energy 5).
check('all card costs fit max energy', Object.values(G.CARDS).every((c) => c.cost <= 5));

console.log('\n' + pass + '/' + (pass + fail) + ' checks passed');
process.exit(fail ? 1 : 0);
