import ts from 'typescript';
import {issue} from './core.mjs';

export const rules=[
 'OQE-LITERAL-GLOBAL-REPLACE','OQE-CODEPOINT-READ','OQE-CODEPOINT-WRITE',
 'OQE-NONINTERACTIVE-CLICK','OQE-NONINTERACTIVE-KEY','OQE-COMPONENT-READONLY-PROPS',
 'OQE-EXECUTABLE-PATH','OQE-COGNITIVE-BUDGET','OQE-JAVA-REPEATED-LITERAL','OQE-JAVA-DIGIT-CLASS',
];
const interactiveTags=new Set(['button','a','input','select','textarea','summary','option']);
const interactiveRoles=new Set(['button','link','checkbox','menuitem','option','radio','switch','tab','treeitem']);
const jsxNames = node=>new Set(node.attributes.properties.filter(ts.isJsxAttribute).map(a=>a.name.getText()));
function jsxReview(node,report){
 const tag=node.tagName.getText();
 if(!/^[a-z]+$/u.test(tag)||interactiveTags.has(tag))return;
 const names=jsxNames(node);
 const role=node.attributes.properties.find(a=>ts.isJsxAttribute(a)&&a.name.getText()==='role');
 const explicitRole=role?.initializer&&ts.isStringLiteral(role.initializer)&&interactiveRoles.has(role.initializer.text);
 if(names.has('onClick')&&(!explicitRole||!names.has('tabIndex')||!names.has('onKeyDown')))
  report('OQE-NONINTERACTIVE-CLICK',node,'Interactive non-native element needs explicit role, focus and keyboard support');
 if(names.has('onKeyDown')&&!names.has('onClick')&&!names.has('tabIndex')&&!names.has('role')&&!names.has('aria-label'))
  report('OQE-NONINTERACTIVE-KEY',node,'Review keyboard handler on a non-focusable unnamed element');
}
function literalGlobalRegex(node){
 if(node?.kind!==ts.SyntaxKind.RegularExpressionLiteral)return false;
 const regex=node.getText();
 return /^\/(?:[A-Za-z0-9 _-]|\\[+/])+\/g$/u.test(regex);
}
function reviewMemberCall(node,callee,report){
 const member=callee.name.text;
 if(member==='replace'&&literalGlobalRegex(node.arguments[0]))
  report('OQE-LITERAL-GLOBAL-REPLACE',node,'Prefer replaceAll for a literal global replacement');
 if(member==='charCodeAt')report('OQE-CODEPOINT-READ',node,'Review Unicode code point handling; prefer codePointAt for characters');
 if(member==='fromCharCode'&&callee.expression.getText()==='String')
  report('OQE-CODEPOINT-WRITE',node,'Review Unicode construction; prefer String.fromCodePoint for characters');
}
function reviewProcessCall(node,callee,report){
 if(!ts.isIdentifier(callee)||!['execFile','execFileSync','spawn','spawnSync'].includes(callee.text))return;
 const command=node.arguments[0];
 if(command&&ts.isStringLiteral(command)&&!command.text.startsWith('/')&&!/^[A-Za-z]:[\\/]/u.test(command.text))
  report('OQE-EXECUTABLE-PATH',node,'Resolve a trusted absolute executable instead of relying on PATH');
}
function callReview(node,report){
 const callee=node.expression;
 if(ts.isPropertyAccessExpression(callee))reviewMemberCall(node,callee,report);
 reviewProcessCall(node,callee,report);
}
function cognitiveScore(fn){
 let total=0;
 function count(node,depth=0){
  if(node!==fn&&ts.isFunctionLike(node))return;
  const branch=ts.isIfStatement(node)||ts.isForStatement(node)||ts.isForOfStatement(node)||ts.isForInStatement(node)||ts.isWhileStatement(node)||ts.isDoStatement(node)||ts.isSwitchStatement(node)||ts.isCatchClause(node)||ts.isConditionalExpression(node);
  if(branch)total+=1+depth;
  if(ts.isBinaryExpression(node)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind))total++;
  ts.forEachChild(node,child=>count(child,depth+(branch?1:0)));
 }
 count(fn);return total;
}
function functionReview(node,report){
 if(!node.body)return;
 const score=cognitiveScore(node);
 if(score>15)report('OQE-COGNITIVE-BUDGET',node,`Local weighted complexity ${score} exceeds 15 (not exact Sonar metric)`);
 if(!ts.isFunctionDeclaration(node)||!node.name||!/^[A-Z]/u.test(node.name.text))return;
 const props=node.parameters[0]?.type;
 if(props&&ts.isTypeLiteralNode(props)&&props.members.some(m=>ts.isPropertySignature(m)&&!m.modifiers?.some(x=>x.kind===ts.SyntaxKind.ReadonlyKeyword)))
  report('OQE-COMPONENT-READONLY-PROPS',node.parameters[0],'Declare inline component properties readonly');
}

export function analyzeReview(path,source){
 const findings=[];
 function report(rule,node,message){
  const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;
  const endLine=source.getLineAndCharacterOfPosition(node.end).line+1;
  findings.push(issue({rule,path,line,endLine,severity:'MAJOR',message,identity:node.getText(source)}));
 }
 function walk(node){
  if(ts.isCallExpression(node))callReview(node,report);
  if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))jsxReview(node,report);
  if(ts.isFunctionLike(node))functionReview(node,report);
  ts.forEachChild(node,walk);
 }
 walk(source);
 return findings;
}

// Java: tokenize comments and quoted strings, not substring matching comments.
// Repeated long literals and simple digit classes are limited local heuristics.
export function analyzeJavaReview(path,text){
 const findings=[],seen=new Map();
 const comment=/\/\*[\s\S]*?\*\/|\/\/[^\n]*/u;
 const quoted=/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/u;
 const token=new RegExp(`${comment.source}|${quoted.source}`,'gu');
 for(const match of text.matchAll(token)){
  const raw=match[0];
  if(!raw.startsWith('"'))continue;
  const value=raw.slice(1,-1);
  const line=text.slice(0,match.index).split('\n').length;
  if(value.length>=8){
   const prior=seen.get(value)??[];
   prior.push(line);seen.set(value,prior);
  }
  if(value.startsWith('[0-9]')&&/\.matches\(\s*$/u.test(text.slice(Math.max(0,match.index-24),match.index)))
   findings.push(issue({rule:'OQE-JAVA-DIGIT-CLASS',path,line,severity:'MINOR',message:'Review concise digit class in Java regex',identity:value}));
 }
 for(const [value,lines] of seen)if(lines.length>=3)
  findings.push(issue({rule:'OQE-JAVA-REPEATED-LITERAL',path,line:lines[0],endLine:lines[0],related:lines.slice(1).map(line=>({line,endLine:line})),severity:'MAJOR',message:`Literal appears ${lines.length} times; extract a shared constant`,identity:value}));
 return findings;
}
