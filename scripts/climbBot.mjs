/**
 * Where a player who can see the screen would steer in Colossus Climb. `notices` decides whether this
 * player spots a given threat. Self-contained, so a browser script can inject it into the page.
 */
export function climbTarget(run, { FORK_FROM, FORK_TO, LOCKS, TRACK }, { notices = () => true, bold = true } = {}) {
  const swat = run.swats.find(s => s.active && !s.landed);
  if (swat && notices('swat' + run.time.toFixed(0).slice(0, -1) + swat.zone + Math.round(run.time - swat.t))) {
    if (swat.zone === 'centre') return run.x < 0 ? -TRACK : TRACK;
    return swat.zone === 'left' ? 3.4 : -3.4;
  }
  if (run.shakeT >= 0 && notices('shake' + run.chain.h)) return run.chain.x;
  const rock = run.rocks.find(r => r.active && r.h > run.h - run.ry);
  if (rock && notices('rock' + rock.x + Math.round(run.time - rock.t))) {
    if (run.route && run.h < FORK_TO) return run.route * (Math.abs(rock.x) > 3 ? 2 : 4.6);
    return rock.x === 0 ? TRACK : -Math.sign(rock.x) * 2.6;
  }
  if (run.phase === 'crown') return LOCKS[run.lock];
  const near = h => h > run.h - 3 && h < run.h + 14;
  const plates = run.plates.filter(p => p.h - p.length / 2 < run.h + run.ry + 8 && p.h + p.length / 2 > run.h - run.ry && notices('plate' + p.h));
  const clear = x => plates.every(p => Math.abs(x - p.x) > p.w / 2 + run.rx * 0.8);
  if (run.h > FORK_FROM - 18 && run.h < FORK_FROM) return (bold ? run.bold : -run.bold) * 3;
  const goals = [...run.runes.filter(r => !r.broken && near(r.h)), ...run.ledges.filter(l => !l.taken && l.h > run.h && near(l.h))]
    .filter(g => !run.route || run.h >= FORK_TO || Math.sign(g.x) === run.route)
    .sort((a, b) => a.h - b.h);
  const goal = goals.find(g => clear(g.x));
  if (goal) return goal.x;
  if (clear(run.x)) return run.x;
  for (const x of [0, 2, -2, 3, -3, 4.6, -4.6]) if (clear(x) && (!run.route || run.h >= FORK_TO || Math.sign(x) === run.route)) return x;
  return run.x;
}
