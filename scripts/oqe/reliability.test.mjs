import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAstro } from './astro.mjs';
const rules=(text,path='src/example.tsx')=>analyzeAstro(path,text).map(x=>x.rule);
test('flags nested conditional, implicit sort, and Error construction',()=>{
 const found=rules('const x=a?b?1:2:3; const y=["b","a"].sort(); throw Error("x");');
 for(const name of ['OQE-NESTED-CONDITIONAL','OQE-ORDERED-SORT','OQE-ERROR-CONSTRUCTOR'])assert.ok(found.includes(name));
 assert.deepEqual(rules('const x=a?1:2; const y=["b","a"].sort((a,b)=>a.localeCompare(b)); throw new Error("x");'),[]);
});
test('flags only excessive nested function depth',()=>{
 assert.ok(rules('function a(){function b(){function c(){function d(){function e(){function f(){return 1}}}}}}').includes('OQE-FUNCTION-NESTING'));
 assert.ok(!rules('function a(){function b(){return 1}}').includes('OQE-FUNCTION-NESTING'));
});
test('reject unsupported article disabled attribute but not button',()=>{
 assert.ok(rules('const el=<article aria-disabled="true"/>').includes('OQE-ARTICLE-ARIA-DISABLED'));
 assert.ok(!rules('const el=<button disabled/>').includes('OQE-ARTICLE-ARIA-DISABLED'));
});
test('flags exact duplicate CSS selectors in same top-level scope',()=>{
 assert.ok(rules('.a{color:red}\n@media(max-width:100px){.a{color:blue}}\n.a{padding:1px}', 'src/test.css').includes('OQE-CSS-DUPLICATE-SELECTOR'));
 assert.ok(!rules('.a{color:red}\n@media(max-width:100px){.a{color:blue}}', 'src/test.css').includes('OQE-CSS-DUPLICATE-SELECTOR'));
});
