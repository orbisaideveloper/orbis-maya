import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeAstro} from './astro.mjs';
const rules=(src,path='src/example.tsx')=>analyzeAstro(path,src).map(x=>x.rule);
test('literal replacements and Unicode operations',()=>{
 const r=rules('const a=s.replace(/x/g,"y"); const b=s.charCodeAt(0); const c=String.fromCharCode(65);');
 for(const id of ['OQE-LITERAL-GLOBAL-REPLACE','OQE-CODEPOINT-READ','OQE-CODEPOINT-WRITE'])assert.ok(r.includes(id));
 assert.ok(!rules('const a=s.replace(/\\d/g,"y"); const b=s.codePointAt(0); const c=String.fromCodePoint(65);').some(x=>['OQE-LITERAL-GLOBAL-REPLACE','OQE-CODEPOINT-READ','OQE-CODEPOINT-WRITE'].includes(x)));
});
test('keyboard and click controls, and proper native elements',()=>{
 const r=rules('const a=<div onClick={f}/>; const b=<div onKeyDown={f}/>;');
 assert.ok(r.includes('OQE-NONINTERACTIVE-CLICK'));assert.ok(r.includes('OQE-NONINTERACTIVE-KEY'));
 assert.ok(!rules('const a=<button onClick={f} onKeyDown={f}/>; const b=<div role="button" tabIndex={0} onClick={f} onKeyDown={f}/>;').some(x=>x.startsWith('OQE-NONINTERACTIVE-')));
});
test('inline props and explicit readonly contract',()=>{
 assert.ok(rules('function Widget({name}:{name:string}){return <p>{name}</p>}').includes('OQE-COMPONENT-READONLY-PROPS'));
 assert.ok(!rules('function Widget({name}:{readonly name:string}){return <p>{name}</p>}').includes('OQE-COMPONENT-READONLY-PROPS'));
});
test('unsafe executable resolution',()=>{
 assert.ok(rules('const result=execFileSync("git",["status"]);').includes('OQE-EXECUTABLE-PATH'));
 assert.ok(!rules('const result=execFileSync("/usr/bin/git",["status"]);').includes('OQE-EXECUTABLE-PATH'));
});
test('weighted complexity separately detects deep branching',()=>{
 const source='function f(x){'+Array.from({length:6},()=> 'if(x){').join('')+'return 1;'+'}'.repeat(6)+'}';
 assert.ok(rules(source).includes('OQE-COGNITIVE-BUDGET'));
 assert.ok(!rules('function f(x){if(x)return 1;return 0;}').includes('OQE-COGNITIVE-BUDGET'));
});
test('Java repeated long string and simple digit class, not comments',()=>{
 const source='class A {void x(){call("Google credential unavailable"); call("Google credential unavailable"); call("Google credential unavailable"); text.matches("[0-9]+");}}';
 const r=rules(source,'android/app/src/main/java/A.java');
 assert.ok(r.includes('OQE-JAVA-REPEATED-LITERAL'));assert.ok(r.includes('OQE-JAVA-DIGIT-CLASS'));
 assert.ok(!rules('// "repeated example"\n/* "repeated example" */ class A {String a="repeated example";}','android/app/src/main/java/A.java').includes('OQE-JAVA-REPEATED-LITERAL'));
});
test('literal regex guard preserves escaped plus and slash and ignores patterns',()=>{
 for(const source of ['s.replace(/\\+/g,"x")','s.replace(/\\//g,"x")','s.replace(/word_2/g,"x")']){
  assert.ok(rules(source).includes('OQE-LITERAL-GLOBAL-REPLACE'));
 }
 for(const source of ['s.replace(/x+/g,"x")','s.replace(/x/i,"x")','s.replace(/\\d/g,"x")']){
  assert.ok(!rules(source).includes('OQE-LITERAL-GLOBAL-REPLACE'));
 }
});
test('Java tokenization preserves comment boundaries, escapes and string literals',()=>{
 const source=String.raw`class A {
  String a="https://example.org/quoted";
  String b="https://example.org/quoted";
  // "https://example.org/quoted"
  /* "https://example.org/quoted" */
  String c="https://example.org/quoted";
  String d="escaped \"inside\" text";
  char e='"';
  }`;
 assert.equal(rules(source,'android/app/src/main/java/A.java').filter(x=>x==='OQE-JAVA-REPEATED-LITERAL').length,1);
});
