import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAstro,limits } from './astro.mjs';
import { classify,receipt,digest,overlaps } from './core.mjs';
test('detects oversized module without allowing a touched old issue',()=>{
 const source='/* line */\n'.repeat(limits.css+2),items=analyzeAstro('src/example.css',source);
 assert.equal(items[0].rule,'OQE-MODULE-LINES');
 assert.equal(classify(items,items,[{start:2,end:2}])[0].disposition,'NEW_OR_TOUCHED');
});
test('small CSS and typed functions pass',()=>assert.deepEqual(analyzeAstro('src/test.ts','export function add(a:number,b:number){return a+b;}'),[]));
test('detects branch budget in one function',()=>{
 const text='export function f(x:number){\n'+Array.from({length:25},(_,i)=>`if(x===${i})return ${i};`).join('\n')+'\nreturn -1;}';
 assert.ok(analyzeAstro('src/f.ts',text).some(x=>x.rule==='OQE-TS-BRANCH-BUDGET'));
});
test('counts nested branch points independently',()=>{
 const text='function outer(){function inner(x:number){'+Array.from({length:25},(_,i)=>`if(x===${i})return ${i};`).join('\n')+'return -1;}return inner(0);}';
 const found=analyzeAstro('src/outer.ts',text).filter(x=>x.rule==='OQE-TS-BRANCH-BUDGET');
 assert.equal(found.length,1);assert.match(found[0].message,/inner/);
});
test('receipt scoped success is not complete certification',()=>{
 const value=receipt({base:'a',head:'b',fingerprint:digest('x'),scope:'TEST',files:['a'],findings:[],supportedRules:['RULE'],excluded:[],durationMs:1,limitations:['not global']});
 assert.equal(value.status,'PASS_SCOPED');assert.equal(value.blockingCount,0);
});

test('checks changed-span overlap at both endpoints',()=>{
 assert.equal(overlaps({line:10,endLine:15},[{start:15,end:20}]),true);
 assert.equal(overlaps({line:10,endLine:15},[{start:16,end:20}]),false);
});
test('reuses portable factory scope and same-file clone rules',()=>{
 const factory='export function createExample(){ function independent(){ return 1; } return independent(); }';
 assert.ok(analyzeAstro('src/factory.ts',factory).some(row=>row.rule==='OQE-JS-FACTORY-SCOPE'));
 const body=Array.from({length:15},(_,i)=>`console.log(value + ${i});`).join('\n');
 const clones='function a(value:number){\n'+body+'\n}\nfunction b(value:number){\n'+body+'\n}';
 assert.ok(analyzeAstro('src/clone.ts',clones).some(row=>row.rule==='OQE-JS-CLONE-100'));
});
