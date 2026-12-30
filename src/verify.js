import { cubeCovers } from './solver.js';

// Grammar: OR (+), AND (adjacency or .), NOT (postfix apostrophe or prefix !), parentheses.
function tokenize(source) {
  const tokens=[]; const s=source.replace(/\s+/g,'');
  for(let i=0;i<s.length;){const c=s[i].toUpperCase();
    if(/[A-F]/.test(c)){tokens.push({type:'var',value:c});i++;}
    else if(c==='0'||c==='1'){tokens.push({type:'const',value:c==='1'});i++;}
    else if(c==="'"){tokens.push({type:'not'});i++;}
    else if(c==='!'){tokens.push({type:'prefixNot'});i++;}
    else if(c==='+'||c==='|'||c==='∨'){tokens.push({type:'or'});i++;}
    else if(c==='·'||c==='*'||c==='&'||c==='.'){tokens.push({type:'and'});i++;}
    else if(c==='('||c===')'){tokens.push({type:c});i++;}
    else throw new Error(`Unexpected character: ${s[i]}`);
  }
  // Insert implicit AND between adjacent operands, e.g. A(B+C), AB, A'B.
  const out=[];
  for(let i=0;i<tokens.length;i++){const prev=out[out.length-1],cur=tokens[i];
    if(prev && (prev.type==='var'||prev.type==='const'||prev.type===')'||prev.type==='not') && (cur.type==='var'||cur.type==='const'||cur.type==='('||cur.type==='prefixNot')) out.push({type:'and'});
    out.push(cur);
  }
  return out;
}
export function parseExpression(source) {
  const t=tokenize(source); let p=0;
  function primary(){let node;
    if(t[p]?.type==='prefixNot'){p++;node={type:'not',child:primary()};}
    else if(t[p]?.type==='var'){node={type:'var',name:t[p++].value};}
    else if(t[p]?.type==='const'){node={type:'const',value:t[p++].value};}
    else if(t[p]?.type==='('){p++;node=or();if(t[p]?.type!==')')throw new Error('Missing closing parenthesis.');p++;}
    else throw new Error('Expected a variable or opening parenthesis.');
    while(t[p]?.type==='not'){p++;node={type:'not',child:node};}
    return node;
  }
  function and(){let node=primary();while(t[p]?.type==='and'){p++;node={type:'and',left:node,right:primary()};}return node;}
  function or(){let node=and();while(t[p]?.type==='or'){p++;node={type:'or',left:node,right:and()};}return node;}
  if(!t.length)throw new Error('Enter an expression first.');
  const ast=or();if(p!==t.length)throw new Error('Unexpected token in expression.');return ast;
}

function isLiteral(node) { return node.type === 'var' || (node.type === 'not' && node.child.type === 'var'); }
function flatten(node, type) {
  if (node.type === type) return [...flatten(node.left, type), ...flatten(node.right, type)];
  return [node];
}
export function validateExpressionForm(ast, form) {
  if (form === 'any') return true;
  if (ast.type === 'const') return true;
  if (form === 'sop') {
    return flatten(ast, 'or').every(term => term.type === 'const' || flatten(term, 'and').every(isLiteral));
  }
  return flatten(ast, 'and').every(clause => clause.type === 'const' || flatten(clause, 'or').every(isLiteral));
}
export function evaluate(ast, assignment) {
  if(ast.type==='var')return Boolean(assignment[ast.name]);
  if(ast.type==='const')return ast.value;
  if(ast.type==='not')return !evaluate(ast.child,assignment);
  if(ast.type==='and')return evaluate(ast.left,assignment)&&evaluate(ast.right,assignment);
  return evaluate(ast.left,assignment)||evaluate(ast.right,assignment);
}
export function verifyExpression({ expression, variableCount, ones, dontCares, form = 'any' }) {
  const ast=parseExpression(expression);
  if (!validateExpressionForm(ast, form)) throw new Error(`Expression is not in the selected ${form.toUpperCase()} structure. Check the placement of AND, OR and complemented literals.`);
  const vars=Array.from({length:variableCount},(_,i)=>String.fromCharCode(65+i));
  const usedVars=new Set();
  (function walk(node){if(node.type==='var')usedVars.add(node.name);else if(node.type==='const')return;else if(node.type==='not')walk(node.child);else {if(node.left)walk(node.left);if(node.right)walk(node.right);}})(ast);
  const invalid=[...usedVars].filter(v=>!vars.includes(v));
  if(invalid.length)throw new Error(`Expression uses variable(s) outside the selected ${variableCount}-variable function: ${invalid.join(', ')}.`);
  const dc=new Set(dontCares), one=new Set(ones), errors=[], dcOutputs=[];
  for(let m=0;m<2**variableCount;m++){
    const bits=m.toString(2).padStart(variableCount,'0'), assignment=Object.fromEntries(vars.map((v,i)=>[v,bits[i]==='1']));
    const actual=Number(evaluate(ast,assignment));
    if(dc.has(m))dcOutputs.push({minterm:m,output:actual});
    else if(actual!==Number(one.has(m)))errors.push({minterm:m,expected:Number(one.has(m)),actual});
  }
  return { valid:errors.length===0, errors, dcOutputs, ast };
}
export function verifyGroups({ patterns, variableCount, form, ones, dontCares }) {
  const target=form==='sop'?new Set(ones):new Set(Array.from({length:2**variableCount},(_,i)=>i).filter(i=>!ones.includes(i)&&!dontCares.includes(i)));
  const forbidden=new Set(form==='sop'?Array.from({length:2**variableCount},(_,i)=>i).filter(i=>!ones.includes(i)&&!dontCares.includes(i)):ones);
  const normalized=patterns.map(x=>x.trim());
  const errors=[];
  normalized.forEach((p,i)=>{if(!new RegExp(`^[01-]{${variableCount}}$`).test(p))errors.push(`Group ${i+1} must contain exactly ${variableCount} characters (0, 1 or -).`);});
  if(errors.length)return {valid:false,errors,uncovered:[...target]};
  const covered=new Set();
  normalized.forEach((pattern,i)=>{
    const members=Array.from({length:2**variableCount},(_,m)=>m).filter(m=>cubeCovers(pattern,m,variableCount));
    const bad=members.filter(m=>forbidden.has(m));
    if(bad.length)errors.push(`Group ${i+1} (${pattern}) incorrectly includes specified ${form==='sop'?'0':'1'} minterm(s): ${bad.join(', ')}.`);
    members.forEach(m=>covered.add(m));
  });
  const uncovered=[...target].filter(m=>!covered.has(m));
  if(uncovered.length)errors.push(`Required ${form==='sop'?'1':'0'} minterm(s) not covered: ${uncovered.join(', ')}.`);
  return {valid:errors.length===0,errors,uncovered:[...uncovered]};
}


// Identify whether a selected set is exactly one Boolean cube.
// This also handles K-map wraparound because membership is checked in binary
// minterm space rather than by screen-row/column adjacency.
export function identifyCube({ selectedMinterms, variableCount, allowedMinterms, requiredMinterms }) {
  const selected = new Set(selectedMinterms);
  const allowed = new Set(allowedMinterms);
  const required = new Set(requiredMinterms);
  if (!selected.size || [...selected].some(m => !Number.isInteger(m) || m < 0 || m >= 2 ** variableCount)) return null;
  if ([...selected].some(m => !allowed.has(m)) || ![...selected].some(m => required.has(m))) return null;

  function* patterns(pos, prefix = '') {
    if (pos === variableCount) { yield prefix; return; }
    for (const bit of ['0', '1', '-']) yield* patterns(pos + 1, prefix + bit);
  }
  for (const pattern of patterns(0)) {
    const members = Array.from({ length: 2 ** variableCount }, (_, m) => m)
      .filter(m => cubeCovers(pattern, m, variableCount));
    if (members.length === selected.size && members.every(m => selected.has(m))) {
      return { pattern, members };
    }
  }
  return null;
}
