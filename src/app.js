import { solveBoth, cubeCovers } from './solver.js';
import { verifyExpression, verifyGroups, identifyCube } from './verify.js';

const $ = id => document.getElementById(id);
const GROUP_COLORS = ['#55c7ff','#f08bd5','#a6e36b','#ffad5c','#b29aff','#f16f75','#5ee0c1','#e8d56b'];
let state = { n: 4, ones: [0,1,2,5,7,8,10,14], dc: [3,11,15], results: null };
let selectedCells = new Set();
let manualGroups = [];
let selecting = false;

function parseList(value,n,label) {
  if (!value.trim()) return [];
  const raw=value.split(',').map(s=>s.trim());
  if(raw.some(s=>!/^\d+$/.test(s))) throw new Error(`${label}: use comma-separated whole numbers.`);
  const nums=raw.map(Number);
  if(new Set(nums).size!==nums.length) throw new Error(`${label}: duplicate minterm detected.`);
  const max=2**n-1;
  if(nums.some(x=>x<0||x>max)) throw new Error(`${label}: values must be between 0 and ${max}.`);
  return nums.sort((a,b)=>a-b);
}
function readInputs() {
  const n=Number($('variable-count').value);
  const ones=parseList($('ones-input').value,n,'1 minterms');
  const dc=parseList($('dc-input').value,n,"Don't-care minterms");
  const overlap=ones.filter(x=>dc.includes(x));
  if(overlap.length) throw new Error(`Minterm(s) cannot be both 1 and don't-care: ${overlap.join(', ')}.`);
  return {n,ones,dc};
}
function grayBits(n) {
  return Array.from({length:2**n},(_,i)=>i^(i>>1)).map(x=>x.toString(2).padStart(n,'0'));
}
function activeVisualGroups() {
  const form=$('visual-form').value;
  const solutionIndex=Number($('visual-solution').value)||0;
  return state.results?.[form]?.solutions?.[solutionIndex]?.cubes || [];
}
function renderMap() {
  const n=state.n,rowVars=Math.floor(n/2),colVars=n-rowVars;
  const rows=grayBits(rowVars),cols=grayBits(colVars);
  const values=new Map();
  state.ones.forEach(x=>values.set(x,1));
  state.dc.forEach(x=>values.set(x,'X'));
  let html='<table class="kmap"><thead><tr><th></th><th colspan="'+cols.length+'">'+Array.from({length:colVars},(_,i)=>String.fromCharCode(65+rowVars+i)).join('')+'</th></tr><tr><th>'+Array.from({length:rowVars},(_,i)=>String.fromCharCode(65+i)).join('')+'</th>'+cols.map(x=>`<th>${x}</th>`).join('')+'</tr></thead><tbody>';
  rows.forEach(r=>{
    html+=`<tr><th>${r}</th>`;
    cols.forEach(c=>{
      const m=parseInt(r+c,2),v=values.get(m)??0,cls=v===1?'one':v==='X'?'dc':'';
      html+=`<td class="${cls}${selectedCells.has(m)?' selected-cell':''}" data-cell="${m}"><span class="cell-index">m${m}</span><button type="button" data-minterm="${m}" aria-label="Minterm ${m}, value ${v}">${v}</button></td>`;
    });
    html+='</tr>';
  });
  $('kmap-container').innerHTML=html+'</tbody></table>';
  $('kmap-container').querySelectorAll('button[data-minterm]').forEach(btn=>btn.addEventListener('click',()=>{
    const m=Number(btn.dataset.minterm);
    if(selecting) {
      selectedCells.has(m)?selectedCells.delete(m):selectedCells.add(m);
      renderMap();
      updateManualControls();
      return;
    }
    const current=state.dc.includes(m)?'X':state.ones.includes(m)?1:0;
    const next=current===0?1:current===1?'X':0;
    state.ones=state.ones.filter(x=>x!==m);
    state.dc=state.dc.filter(x=>x!==m);
    if(next===1)state.ones.push(m);
    if(next==='X')state.dc.push(m);
    resetManualState();
    syncInputs();
    renderMap();
    runSolver();
  }));
  renderGroupOutlines();
}
function renderGroupOutlines() {
  const cells=$('kmap-container').querySelectorAll('td[data-cell]');
  cells.forEach(td=>{
    const m=Number(td.dataset.cell);
    const memberships=[];
    if($('show-auto-groups').checked) {
      activeVisualGroups().forEach((cube,i)=>{if(cubeCovers(cube,m,state.n))memberships.push({color:GROUP_COLORS[i%GROUP_COLORS.length],index:i,kind:'auto'});});
    }
    manualGroups.forEach((group,i)=>{if(group.members.includes(m))memberships.push({color:GROUP_COLORS[(i+4)%GROUP_COLORS.length],index:i,kind:'manual'});});
    const old=td.querySelector('.group-outlines');
    if(old)old.remove();
    if(!memberships.length)return;
    const layer=document.createElement('span');
    layer.className='group-outlines';
    memberships.forEach((g,j)=>{
      const outline=document.createElement('span');
      outline.className=`group-outline ${g.kind==='manual'?'manual-outline':''}`;
      outline.style.setProperty('--group-color',g.color);
      outline.style.setProperty('--group-inset',`${2+j*3}px`);
      outline.title=`${g.kind==='auto'?'Automatic':'Manual'} group ${g.index+1}`;
      layer.append(outline);
    });
    td.append(layer);
  });
}
function syncInputs() {
  $('ones-input').value=[...state.ones].sort((a,b)=>a-b).join(', ');
  $('dc-input').value=[...state.dc].sort((a,b)=>a-b).join(', ');
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderSolutions(target,result) {
  if(!result.solutions.length){$(target).innerHTML='<p class="empty-state">No solution found.</p>';return;}
  const list=result.solutions.map((s,i)=>`<article class="solution"><div class="solution-meta">SOLUTION ${i+1} · ${s.terms} term(s) · ${s.literals} literal(s)</div><div class="formula">${escapeHtml(s.expression)}</div><div class="solution-meta">Groups: ${s.cubes.map((cube,gi)=>`<span class="cube-chip" style="--group-color:${GROUP_COLORS[gi%GROUP_COLORS.length]}">${escapeHtml(cube)}</span>`).join(' ')}</div></article>`).join('');
  $(target).innerHTML=list+(result.truncated?'<p class="more-note">Enumeration limit reached. More minimum solutions may exist.</p>':`<p class="solution-meta">${result.solutions.length} distinct minimum expression(s) found. Cost: ${result.cost.terms} terms, ${result.cost.literals} literals.</p>`);
}
function updateVisualSelectors() {
  const form=$('visual-form').value;
  const solutions=state.results?.[form]?.solutions||[];
  $('visual-solution').innerHTML=solutions.map((s,i)=>`<option value="${i}">Solution ${i+1} · ${s.terms} term(s), ${s.literals} literal(s)</option>`).join('')||'<option value="0">No solution</option>';
  renderGroupOutlines();
}
function runSolver() {
  state.results=solveBoth({variableCount:state.n,ones:state.ones,dontCares:state.dc});
  const form=$('output-form').value;
  if(form==='both'||form==='sop')renderSolutions('sop-results',state.results.sop);
  else $('sop-results').innerHTML='<p class="empty-state">SOP hidden by output selection.</p>';
  if(form==='both'||form==='pos')renderSolutions('pos-results',state.results.pos);
  else $('pos-results').innerHTML='<p class="empty-state">POS hidden by output selection.</p>';
  updateVisualSelectors();
}
function showError(id,msg) {
  $(id).innerHTML=`<div class="report-card fail">${escapeHtml(msg)}</div>`;
}
function resetManualState() {
  selectedCells.clear();
  manualGroups=[];
  selecting=false;
  $('manual-mode-btn').textContent='Select cells';
  $('manual-group-report').innerHTML='';
  updateManualControls();
}
function updateManualControls() {
  $('create-manual-group-btn').disabled=selectedCells.size===0;
  $('clear-selection-btn').disabled=selectedCells.size===0;
  $('manual-selection-count').textContent=`${selectedCells.size} cell(s) selected`;
  $('manual-groups-list').innerHTML=manualGroups.length
    ?manualGroups.map((g,i)=>`<div class="manual-group-row"><span><b>Group ${i+1}</b> · ${escapeHtml(g.pattern)} · ${g.members.length} cells</span><button type="button" class="remove-group" data-remove-group="${i}" aria-label="Remove group ${i+1}">Remove</button></div>`).join('')
    :'<p class="empty-state">No manual groups created yet.</p>';
  $('manual-groups-list').querySelectorAll('[data-remove-group]').forEach(btn=>btn.addEventListener('click',()=>{
    manualGroups.splice(Number(btn.dataset.removeGroup),1);
    updateManualControls();renderGroupOutlines();
  }));
}
function findExactCube(selected,form) {
  const required=form==='sop'
    ?state.ones
    :Array.from({length:2**state.n},(_,i)=>i).filter(i=>!state.ones.includes(i)&&!state.dc.includes(i));
  return identifyCube({
    selectedMinterms:selected,
    variableCount:state.n,
    allowedMinterms:[...required,...state.dc],
    requiredMinterms:required
  });
}
function validateManualGroups() {
  const form=$('manual-form').value;
  const patterns=manualGroups.map(g=>g.pattern);
  const result=verifyGroups({patterns,variableCount:state.n,form,ones:state.ones,dontCares:state.dc});
  const best=state.results[form].cost;
  const literals=patterns.reduce((sum,p)=>sum+p.replaceAll('-','').length,0);
  let html=result.valid
    ?'<span class="pass">VALID MANUAL GROUPING</span><br>Every required minterm is covered and no group includes a forbidden cell.'
    :'<span class="fail">INVALID MANUAL GROUPING</span><br>'+result.errors.map(escapeHtml).join('<br>');
  if(result.valid)html+=`<br>${patterns.length===best.terms&&literals===best.literals?'<span class="pass">MINIMUM COST MATCH</span>':'<span class="neutral">Valid, but not minimum under the project cost rule.</span>'} Cost: ${patterns.length} terms, ${literals} literals. Minimum: ${best.terms} terms, ${best.literals} literals.`;
  $('manual-group-report').innerHTML=`<div class="report-card">${html}</div>`;
}
$('solve-btn').addEventListener('click',()=>{
  try {
    const x=readInputs();
    state={n:x.n,ones:x.ones,dc:x.dc,results:null};
    resetManualState();
    $('input-error').textContent='';
    renderMap();runSolver();
  } catch(e) {$('input-error').textContent=e.message;}
});
$('example-btn').addEventListener('click',()=>{
  $('variable-count').value='4';
  $('ones-input').value='0, 1, 2, 5, 7, 8, 10, 14';
  $('dc-input').value='3, 11, 15';
  $('output-form').value='both';
  $('solve-btn').click();
});
$('verify-expression-btn').addEventListener('click',()=>{
  try {
    const x=readInputs(),r=verifyExpression({expression:$('expression-input').value,variableCount:x.n,ones:x.ones,dontCares:x.dc,form:$('verify-form').value});
    const msg=r.valid?`<span class="pass">VALID — equivalent on every specified input.</span><br>All ${2**x.n-x.dc.length} specified input combinations match. Don't-care outputs are unrestricted.`:`<span class="fail">NOT EQUIVALENT — ${r.errors.length} mismatch(es).</span><br>`+r.errors.map(e=>`m${e.minterm}: expected ${e.expected}, got ${e.actual}`).join('<br>');
    $('expression-report').innerHTML=`<div class="report-card">${msg}</div>`;
  } catch(e) {showError('expression-report',e.message);}
});
$('verify-groups-btn').addEventListener('click',()=>{
  try {
    const x=readInputs(),patterns=$('groups-input').value.split(',').map(s=>s.trim()).filter(Boolean),form=$('group-form').value;
    const r=verifyGroups({patterns,variableCount:x.n,form,ones:x.ones,dontCares:x.dc});
    let status=r.valid?'<span class="pass">VALID GROUPING</span><br>All required cells are covered, and no group includes a forbidden cell.':'<span class="fail">INVALID GROUPING</span><br>'+r.errors.map(escapeHtml).join('<br>');
    if(r.valid&&state.results) {
      const literals=patterns.reduce((sum,p)=>sum+p.replaceAll('-','').length,0),best=state.results[form].cost;
      status+=`<br>${patterns.length===best.terms&&literals===best.literals?'<span class="pass">MINIMUM COST MATCH</span>':'<span class="neutral">Valid, but not minimum under the project cost rule.</span>'} Your cost: ${patterns.length} terms, ${literals} literals. Minimum: ${best.terms} terms, ${best.literals} literals.`;
    }
    $('group-report').innerHTML=`<div class="report-card">${status}</div>`;
  } catch(e) {showError('group-report',e.message);}
});
$('manual-mode-btn').addEventListener('click',()=>{
  selecting=!selecting;
  $('manual-mode-btn').textContent=selecting?'Finish selecting':'Select cells';
  $('manual-mode-btn').classList.toggle('active',selecting);
  $('manual-instructions').textContent=selecting?'Tap K-map cells to select or deselect them. Selected cells are outlined.':'Select cells mode is off. Normal cell taps edit 0 / 1 / X values.';
});
$('create-manual-group-btn').addEventListener('click',()=>{
  const form=$('manual-form').value;
  const found=findExactCube([...selectedCells],form);
  if(!found) {
    $('manual-group-report').innerHTML='<div class="report-card fail">INVALID SELECTION — selected cells must form one complete power-of-two Boolean group, contain only the required value or X cells, and include at least one required cell. Gray-code wraparound is handled automatically.</div>';
    return;
  }
  if(manualGroups.some(g=>g.pattern===found.pattern)) {
    $('manual-group-report').innerHTML=`<div class="report-card neutral">Group ${escapeHtml(found.pattern)} already exists.</div>`;
    return;
  }
  manualGroups.push(found);
  selectedCells.clear();
  selecting=false;
  $('manual-mode-btn').textContent='Select cells';
  $('manual-mode-btn').classList.remove('active');
  $('manual-instructions').textContent='Select cells mode is off. Normal cell taps edit 0 / 1 / X values.';
  updateManualControls();renderMap();validateManualGroups();
});
$('clear-selection-btn').addEventListener('click',()=>{
  selectedCells.clear();renderMap();updateManualControls();
});
$('clear-manual-groups-btn').addEventListener('click',()=>{
  manualGroups=[];$('manual-group-report').innerHTML='';
  updateManualControls();renderGroupOutlines();
});
$('validate-manual-groups-btn').addEventListener('click',validateManualGroups);
$('manual-form').addEventListener('change',()=>{
  manualGroups=[];selectedCells.clear();$('manual-group-report').innerHTML='';
  updateManualControls();renderGroupOutlines();
});
$('visual-form').addEventListener('change',updateVisualSelectors);
$('visual-solution').addEventListener('change',renderGroupOutlines);
$('show-auto-groups').addEventListener('change',renderGroupOutlines);
$('variable-count').addEventListener('change',()=>{
  $('input-error').textContent='Variable count changed. Re-enter or check minterms for the new range, then generate the map.';
});
$('output-form').addEventListener('change',()=>{if(state.results)runSolver();});
updateManualControls();
$('solve-btn').click();
