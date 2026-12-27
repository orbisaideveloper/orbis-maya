import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { resolve,relative,sep,basename } from 'node:path';
import {performance} from 'node:perf_hooks';
import { analyzeAstro,rules } from './astro.mjs';
import { classify,digest,receipt } from './core.mjs';
const git=(args,cwd=process.cwd())=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024});
const start=performance.now(),root=realpathSync(git(['rev-parse','--show-toplevel']).trim());
const args=process.argv.slice(2);
if(args.length>2||(args.length&&(args[0]!=='--base'||!args[1])))throw Error('Usage: npm run quality:oqe -- [--base SHA_OR_REF]');
const ref=args[1]??'HEAD';if(!/^[A-Za-z0-9_./^~@{}-]+$/u.test(ref)||ref.startsWith('-'))throw Error('OQE_INVALID_BASE');
const base=git(['rev-parse','--verify',`${ref}^{commit}`],root).trim(),head=git(['rev-parse','HEAD'],root).trim();
const roots=['src','android/app/src/main/java'];
const changed=git(['diff','--name-only','--diff-filter=ACMRT','--no-renames','-z',base,'--',...roots],root).split('\0').filter(Boolean);
const untracked=git(['ls-files','--others','--exclude-standard','-z','--',...roots],root).split('\0').filter(Boolean);
const all=[...new Set([...changed,...untracked])].sort();
const applicable=path=>/\.(tsx?|[cm]?js|jsx|css|java)$/u.test(path)&&!/\.(test|spec)\./u.test(path);
const files=all.filter(applicable),excluded=all.filter(path=>!applicable(path)),fingerprints=[],findings=[];
for(const path of files){
 const filename=resolve(root,path),rel=relative(root,filename),actual=relative(root,realpathSync(filename));
 if(rel==='..'||rel.startsWith(`..${sep}`)||actual!==rel||!lstatSync(filename).isFile())throw Error(`OQE_UNSAFE_SOURCE ${basename(path)}`);
 const text=readFileSync(filename,'utf8');fingerprints.push([path,digest(text)]);
 const existed=git(['ls-tree','--name-only',base,'--',path],root).trim()===path;
 const before=existed?analyzeAstro(path,git(['show',`${base}:${path}`],root)):[];
 const hunks=existed?git(['diff','--no-ext-diff','--unified=0',base,'--',path],root).split('\n').map(line=>/^@@ .* \+(\d+)(?:,(\d+))? @@/u.exec(line)).filter(Boolean).map(m=>({start:Number(m[1]),end:Number(m[1])+Number(m[2]??1)-1})).filter(x=>x.end>=x.start):[{start:1,end:text.split('\n').length}];
 findings.push(...classify(before,analyzeAstro(path,text),hunks));
}
const out=receipt({base,head,fingerprint:digest(JSON.stringify(fingerprints)),files,findings,supportedRules:rules,excluded,scope:'CHANGED_ASTRO_TS_JS_CSS_JAVA',limitations:['TS/JS same-file clone, factory scope, function line count and branch heuristic; CSS/Java module line count only.','Not full Sonar, security, cross-file duplication, test coverage or runtime certification. Existing independent gates remain.'],durationMs:Math.round(performance.now()-start)});
console.log(JSON.stringify(out,null,2));if(out.status==='FAIL')process.exitCode=1;
