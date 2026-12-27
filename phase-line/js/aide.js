// While a player fights in first person, the rest of that player's units look after themselves: they take zones, hold them, retreat to recover, bring up supplies and call in
// reinforcements with that player's points. It is the computer commander (ai.js) on the player's side, but it never calls artillery or builds. The host runs it for everybody.
import { UNITS } from './data.js'; import { think } from './ai.js';

export function aide(sim) { if (sim.tick % 20 || sim.winner != null || sim.prep != null) return; const T = sim.teams[0], led = sim.units.filter(u => u.team === 0 && u.lead && u.hp > 0), owners = new Set(led.map(u => u.owner));
  if (!led.length) { if (T.ai) { release(sim, T.ai, () => true); T.ai = null; } return; }
  const A = T.ai ??= { job: {}, want: null, target: null }, got = A.got ??= {}; release(sim, A, u => !owners.has(u.owner) || u.lead || u.hold);
  // An order the player gave is finished first. A unit told to hold its fire was put there for a reason and stays.
  for (const u of sim.units) if (u.team === 0 && owners.has(u.owner) && !u.lead && !u.hold && !UNITS[u.type].fixed && (!u.orders.length || u.orders[0].auto)) got[u.id] = 1;
  think(sim, 0, { led, owners, takes: u => !!got[u.id] }); }
// Back under the player's command. They finish what they are doing, but nobody lies in wait any longer.
function release(sim, A, which) { for (const k in A.got) { const u = sim.byId.get(+k); if (u && u.hp > 0 && !which(u)) continue; if (u) u.lurk = 0; delete A.got[k]; delete A.job[k]; delete A.nest?.[k]; } }
