import ts from 'typescript';
import {issue} from './core.mjs';

export const rules=['OQE-NESTED-CONDITIONAL','OQE-FUNCTION-NESTING','OQE-ERROR-CONSTRUCTOR','OQE-ORDERED-SORT','OQE-ARTICLE-ARIA-DISABLED','OQE-CSS-DUPLICATE-SELECTOR'];

function inspectCall(node,report){
 if(!ts.isCallExpression(node))return;
 const callee=node.expression;
 if(ts.isIdentifier(callee)&&callee.text==='Error')report('OQE-ERROR-CONSTRUCTOR',node,'Use new Error() for explicit construction');
 if(ts.isPropertyAccessExpression(callee)&&callee.name.text==='sort'&&!node.arguments.length)
  report('OQE-ORDERED-SORT',node,'Specify a comparator; implicit order is not an explicit contract');
}
function inspectArticle(node,report){
 if(!(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)))return;
 if(node.tagName.getText()!=='article')return;
 if(node.attributes.properties.some(a=>ts.isJsxAttribute(a)&&a.name.getText()==='aria-disabled'))
  report('OQE-ARTICLE-ARIA-DISABLED',node,'Article is not an interactive disabled control');
}
export function analyzeReliability(path,source){
 const found=[];
 const report=(rule,node,message)=> {
  const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;
  const endLine=source.getLineAndCharacterOfPosition(node.end).line+1;
  found.push(issue({rule,path,line,endLine,severity:'MAJOR',message,identity:node.getText(source)}));
 };
 function walk(node,depth=0,conditional=false){
  const isFunction=ts.isFunctionLike(node)&&!!node.body;
  const level=depth+Number(isFunction);
  const isConditional=ts.isConditionalExpression(node);
  if(isConditional&&conditional)report('OQE-NESTED-CONDITIONAL',node,'Extract nested conditional into a named decision');
  if(isFunction&&level===6)report('OQE-FUNCTION-NESTING',node,'Function nesting exceeds five levels');
  inspectCall(node,report);
  inspectArticle(node,report);
  ts.forEachChild(node,child=>walk(child,level,isFunction?false:conditional||isConditional));
 }
 walk(source);
 return found;
}

// Scope deliberately restricted to exact top-level selector repetitions.
// At-rules, nested rules and comma-list equivalence remain external CSS checks.
function selectorReceipt(path,text,start,end,seen,found){
 const raw=text.slice(start,end),selector=raw.replace(/\/\*[\s\S]*?\*\//gu,' ').trim().replace(/\s+/gu,' ');
 if(!selector||selector.startsWith('@'))return;
 const line=text.slice(0,start+raw.search(/\S/u)).split('\n').length;
 if(seen.has(selector))found.push(issue({rule:'OQE-CSS-DUPLICATE-SELECTOR',path,line,severity:'MAJOR',message:`Duplicate top-level selector (first line ${seen.get(selector)})`,identity:selector}));
 else seen.set(selector,line);
}
export function analyzeCssSelectors(path,text){
 const found=[],seen=new Map();
 let level=0,start=0;
 // Tokenize comments and strings first so embedded curly braces are inert.
 const tokens=/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{};]/gu;
 for(const match of text.matchAll(tokens)){
  const value=match[0],index=match.index;
  switch(value){
   case '{':
    if(level===0)selectorReceipt(path,text,start,index,seen,found);
    level++;
    break;
   case '}':
    level--;
    if(level===0)start=index+1;
    break;
   case ';':
    if(level===0)start=index+1;
    break;
   default: break;
  }
 }
 return found;
}
