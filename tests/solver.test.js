import test from 'node:test';
import assert from 'node:assert/strict';
import { solveBoth } from '../src/solver.js';
import { verifyExpression, verifyGroups } from '../src/verify.js';

test('SOP and POS solutions satisfy specified truth table',()=>{
 const input={variableCount:3,ones:[1,3,5,7],dontCares:[]};
 const r=solveBoth(input);
 assert.ok(r.sop.solutions.length>0);assert.ok(r.pos.solutions.length>0);
 for(const s of r.sop.solutions)assert.equal(verifyExpression({...input,expression:s.expression}).valid,true);
 for(const s of r.pos.solutions)assert.equal(verifyExpression({...input,expression:s.expression}).valid,true);
});
test("don't-care output may be either zero or one",()=>{
 const input={variableCount:2,ones:[1],dontCares:[3]};
 assert.equal(verifyExpression({...input,expression:"A'B"}).valid,true);
 assert.equal(verifyExpression({...input,expression:"B"}).valid,true);
});
test('expression verifier identifies a counterexample',()=>{
 const r=verifyExpression({variableCount:2,ones:[1,2],dontCares:[],expression:'A'});
 assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.minterm===1));
});
test('group verification accepts legal SOP group and rejects forbidden cells',()=>{
 const input={variableCount:2,ones:[2,3],dontCares:[],form:'sop'};
 assert.equal(verifyGroups({...input,patterns:['1-']}).valid,true);
 assert.equal(verifyGroups({...input,patterns:['--']}).valid,false);
});


test('manual selection identifies an exact cube and handles wraparound groups', async()=>{
 const { identifyCube } = await import('../src/verify.js');
 assert.deepEqual(
   identifyCube({selectedMinterms:[0,1,2,3],variableCount:3,allowedMinterms:[0,1,2,3],requiredMinterms:[0,1,2,3]}),
   {pattern:'0--',members:[0,1,2,3]}
 );
 // Gray-code adjacent cells across the visual edge are still a valid Boolean cube.
 assert.deepEqual(
   identifyCube({selectedMinterms:[0,2],variableCount:3,allowedMinterms:[0,2],requiredMinterms:[0,2]}),
   {pattern:'0-0',members:[0,2]}
 );
});
test('manual selection rejects incomplete, forbidden, and non-cube selections', async()=>{
 const { identifyCube } = await import('../src/verify.js');
 assert.equal(identifyCube({selectedMinterms:[0,1,2],variableCount:2,allowedMinterms:[0,1,2,3],requiredMinterms:[0,1,2]}),null);
 assert.equal(identifyCube({selectedMinterms:[0,1],variableCount:2,allowedMinterms:[0,1],requiredMinterms:[2]}),null);
 assert.equal(identifyCube({selectedMinterms:[0,3],variableCount:2,allowedMinterms:[0,3],requiredMinterms:[0,3]}),null);
});
