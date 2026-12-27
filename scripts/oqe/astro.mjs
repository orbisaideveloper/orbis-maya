import ts from 'typescript';
import { issue } from './core.mjs';
import { analyzeJavaScript, rules as jsRules } from './javascript.mjs';
import { analyzeReliability,analyzeCssSelectors,rules as reliabilityRules } from './reliability.mjs';
import {analyzeReview,analyzeJavaReview,rules as reviewRules} from './review-rules.mjs';
export const rules=[...jsRules,...reliabilityRules,...reviewRules,'OQE-MODULE-LINES','OQE-TS-FUNCTION-LINES','OQE-TS-BRANCH-BUDGET'];
export const limits={source:400,css:600,java:350,function:110,branches:22};
const lineAt=(source,position)=>source.getLineAndCharacterOfPosition(position).line+1;
const isFunction=node=>ts.isFunctionLike(node)&&node.body;
function functionFindings(path,source){
  const findings=[];
  const walk=node=>{
    if(isFunction(node)){
      const start=lineAt(source,node.getStart(source));const end=lineAt(source,node.end);
      const name=node.name?.getText(source)??node.parent?.name?.getText(source)??'anonymous';
      if(end-start+1>limits.function)findings.push(issue({rule:'OQE-TS-FUNCTION-LINES',path,line:start,endLine:end,severity:'MAJOR',message:`Function ${name}: ${end-start+1} lines exceed ${limits.function}`,identity:`${name}:function-lines`}));
      let branches=0;
      const count=child=>{
        if(child!==node&&isFunction(child))return;
        if(ts.isIfStatement(child)||ts.isForStatement(child)||ts.isForOfStatement(child)||ts.isForInStatement(child)||ts.isWhileStatement(child)||ts.isDoStatement(child)||ts.isCaseClause(child)||ts.isCatchClause(child)||ts.isConditionalExpression(child))branches++;
        if(ts.isBinaryExpression(child)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(child.operatorToken.kind))branches++;
        ts.forEachChild(child,count);
      };
      count(node);
      if(branches>limits.branches)findings.push(issue({rule:'OQE-TS-BRANCH-BUDGET',path,line:start,endLine:end,severity:'MAJOR',message:`Function ${name}: ${branches} branch points exceed ${limits.branches}`,identity:`${name}:branch-budget`}));
    }
    ts.forEachChild(node,walk);
  };
  walk(source);
  return findings;
}
export function analyzeAstro(path,text){
  const lines=text.split(/\r?\n/u).length-(text.endsWith('\n')?1:0);
  let limit=limits.source;
  if(path.endsWith('.css'))limit=limits.css;
  else if(path.endsWith('.java'))limit=limits.java;
  const size=lines>limit?[issue({rule:'OQE-MODULE-LINES',path,line:1,endLine:Math.max(lines,1),severity:'MAJOR',message:`File has ${lines} lines (limit ${limit}); split by responsibility`,identity:'module-lines'})]:[];
  if(path.endsWith('.css'))return [...size,...analyzeCssSelectors(path,text)];
  if(path.endsWith('.java'))return [...size,...analyzeJavaReview(path,text)];
  if(!/\.[cm]?[jt]sx?$/u.test(path))return size;
  const source=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true);
  if(source.parseDiagnostics.length)throw new Error(`OQE_SOURCE_PARSE_ERROR ${path}`);
  return [...size,...analyzeJavaScript(path,text),...functionFindings(path,source),...analyzeReliability(path,source),...analyzeReview(path,source)];
}
