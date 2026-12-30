// Exact two-level minimization for incompletely specified Boolean functions.
// Objective: first minimize number of terms, then total literals.
export function indexBits(index, n) { return index.toString(2).padStart(n, '0'); }
export function cubeCovers(cube, index, n) {
  const bits = indexBits(index, n);
  return [...cube].every((c, i) => c === '-' || c === bits[i]);
}
function combine(a, b) {
  let diff = -1;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) {
    if (a[i] === '-' || b[i] === '-') return null;
    if (diff !== -1) return null;
    diff = i;
  }
  if (diff === -1) return null;
  return a.slice(0, diff) + '-' + a.slice(diff + 1);
}
function primeImplicants(target, dc, n) {
  let current = [...new Set([...target, ...dc])].map(x => ({ cube: indexBits(x, n), covered: new Set([x]) }));
  const primes = new Map();
  while (current.length) {
    const used = new Set(), next = new Map();
    for (let i = 0; i < current.length; i++) for (let j = i + 1; j < current.length; j++) {
      const cube = combine(current[i].cube, current[j].cube);
      if (!cube) continue;
      used.add(i); used.add(j);
      const covered = new Set([...current[i].covered, ...current[j].covered]);
      if (!next.has(cube)) next.set(cube, { cube, covered });
      else for (const x of covered) next.get(cube).covered.add(x);
    }
    current.forEach((item, i) => { if (!used.has(i)) primes.set(item.cube, item); });
    current = [...next.values()];
  }
  return [...primes.values()].filter(p => target.some(x => cubeCovers(p.cube, x, n)));
}
function enumerateCovers(primes, target, n, limit = 10000) {
  const coverage = primes.map(p => target.filter(x => cubeCovers(p.cube, x, n)));
  const byMinterm = new Map(target.map(x => [x, []]));
  coverage.forEach((xs, i) => xs.forEach(x => byMinterm.get(x).push(i)));
  const results = new Map();
  let bestTerms = Infinity, bestLiterals = Infinity;
  function visit(chosen, covered) {
    if (chosen.length > bestTerms || (chosen.length === bestTerms && chosen.reduce((s,i)=>s+primes[i].cube.replaceAll('-','').length,0) > bestLiterals)) return;
    if (target.every(x => covered.has(x))) {
      const literals = chosen.reduce((s,i)=>s+primes[i].cube.replaceAll('-','').length,0);
      if (chosen.length < bestTerms || (chosen.length === bestTerms && literals < bestLiterals)) {
        bestTerms = chosen.length; bestLiterals = literals; results.clear();
      }
      if (chosen.length === bestTerms && literals === bestLiterals) results.set([...chosen].sort((a,b)=>a-b).join(','), [...chosen]);
      return;
    }
    let uncovered = target.filter(x => !covered.has(x));
    // Branch on the uncovered minterm with the fewest available implicants.
    uncovered.sort((a,b)=>byMinterm.get(a).length-byMinterm.get(b).length);
    const options = byMinterm.get(uncovered[0]).filter(i => !chosen.includes(i));
    for (const i of options) {
      const nextCovered = new Set(covered); coverage[i].forEach(x=>nextCovered.add(x));
      visit([...chosen,i], nextCovered);
      if (results.size >= limit) return;
    }
  }
  if (target.length === 0) return { covers: [[]], truncated: false, cost: { terms: 0, literals: 0 } };
  visit([], new Set());
  return { covers: [...results.values()], truncated: results.size >= limit, cost: { terms: bestTerms, literals: bestLiterals } };
}
function cubeToTerm(cube, form, vars) {
  const literals = [];
  [...cube].forEach((bit,i)=>{
    if (bit === '-') return;
    // For SOP, implicant is true at the cube's assignment.
    // For POS, maxterm is false at the cube's assignment.
    if (form === 'sop') literals.push(bit === '1' ? vars[i] : vars[i] + "'");
    else literals.push(bit === '0' ? vars[i] : vars[i] + "'");
  });
  if (!literals.length) return form === 'sop' ? '1' : '0';
  return form === 'sop' ? literals.join('') : '(' + literals.join(' + ') + ')';
}
export function minimize({ variableCount, ones, dontCares, form }) {
  const n = variableCount, max = 2 ** n;
  const dc = new Set(dontCares), oneSet = new Set(ones);
  const zeroes = Array.from({length:max},(_,i)=>i).filter(i=>!oneSet.has(i)&&!dc.has(i));
  const target = form === 'sop' ? ones : zeroes;
  const primes = primeImplicants(target, [...dc], n);
  const enumeration = enumerateCovers(primes, target, n);
  const vars = Array.from({length:n},(_,i)=>String.fromCharCode(65+i));
  const solutions = enumeration.covers.map(indices => {
    const cubes = indices.map(i=>primes[i].cube);
    const terms = cubes.map(c=>cubeToTerm(c,form,vars));
    return { cubes, expression: form === 'sop' ? terms.join(' + ') || '0' : terms.join('') || '1', terms: indices.length, literals: indices.reduce((s,i)=>s+primes[i].cube.replaceAll('-','').length,0) };
  });
  return { form, solutions, primeImplicants: primes.map(p=>p.cube), cost: enumeration.cost, truncated: enumeration.truncated };
}
export function solveBoth(input) { return { sop: minimize({...input,form:'sop'}), pos: minimize({...input,form:'pos'}) }; }
