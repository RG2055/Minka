// Pure level contract. No DOM, calendar, storage or Three.js dependencies.
export function planLength(level, wave) {
  if (level % 50 === 0) return 6;
  if (wave === 'boss') return level < 50 ? 3 : 4;
  if (wave === 'prism') return 4;
  if (wave === 'chill' || wave === 'rush' || level < 12) return 2;
  return level % 3 === 0 || wave === 'hard' ? 3 : 2;
}

export function makeRecipe(level, index, wave, fruit, palette, compact, drop, boss) {
  const difficulty = (level - 1) / 999;
  const intro = level < 4;
  const pair = !drop && !compact && (boss || (level >= 7 && index > 0 && (level+index)%3 === 0));
  const quota = (intro ? [8,10,12][level-1] : Math.round(13 + difficulty*14 + wave.targetDelta)) + 3*index;
  const first = pair ? Math.ceil(quota*.58) : quota;
  const goals = [{fruit, count:first}];
  if (pair) goals.push({fruit:palette[(palette.indexOf(fruit)+2)%palette.length],count:quota-first});
  const moves = (intro ? 16 : 17 + wave.movesDelta - Math.floor(difficulty*5)) +
    (pair ? 2 : 0) + (drop ? 6 : 0) + (compact ? 2 : 0) + Math.floor(index*.7);
  return {goals,moves,targetCount:quota};
}

export function collect(goals, palette, cleared, harvest, sequential=false) {
  const active = sequential ? goals.find(g=>g.got<g.count) : null;
  if (harvest) {
    const goal=goals.find(g=>g.fruit===harvest.id);
    if(goal)goal.got=Math.min(goal.count,goal.got+harvest.count);
  }
  for (const piece of cleared) {
    if (piece.s === 'bomb') continue;
    const goal = goals.find(g => g.fruit === palette[piece.t]);
    if (goal && (!sequential || goal===active) && goal.got < goal.count) goal.got++;
  }
}

export function faceSeed(level, index) {
  return (Math.imul(level + 1000 * index, 2654435761) ^ 0x517cc1b7) >>> 0;
}
