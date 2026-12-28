import { execFileSync,spawnSync } from 'node:child_process';
import { existsSync,lstatSync, readFileSync, realpathSync } from 'node:fs';
import { resolve,relative,sep,basename } from 'node:path';
import {performance} from 'node:perf_hooks';
import { analyzeAstro,rules } from './astro.mjs';
import { classify,digest,receipt } from './core.mjs';
const trusted=(paths)=>{
 const command=paths.find(p=>existsSync(p));
 if(!command){
  throw new Error('OQE_TRUSTED_EXECUTABLE_MISSING');
 }
 return command;
};
const gitPath=trusted(['/usr/bin/git','/bin/git','/usr/local/bin/git','/data/data/com.termux/files/usr/bin/git']);
const pythonPath=trusted(['/usr/bin/python3','/bin/python3','/usr/local/bin/python3','/data/data/com.termux/files/usr/bin/python3']);
const trustedEnv={...process.env,PATH:'/usr/bin:/bin:/usr/local/bin'};
const git=(args,cwd=process.cwd())=>execFileSync(gitPath,args,{cwd,env:trustedEnv,encoding:'utf8',maxBuffer:32*1024*1024});
const start=performance.now(),root=realpathSync(git(['rev-parse','--show-toplevel']).trim());
const args=process.argv.slice(2);
if(args.length>2||(args.length&&(args[0]!=='--base'||!args[1])))throw new Error('Usage: npm run quality:oqe -- [--base SHA_OR_REF]');
const ref=args[1]??'HEAD';if(!/^[A-Za-z0-9_./^~@{}-]+$/u.test(ref)||ref.startsWith('-'))throw new Error('OQE_INVALID_BASE');
const base=git(['rev-parse','--verify',`${ref}^{commit}`],root).trim(),head=git(['rev-parse','HEAD'],root).trim();
const roots=['src','android/app/src/main/java','scripts'];
const changed=git(['diff','--name-only','--diff-filter=ACMRT','--no-renames','-z',base,'--',...roots],root).split('\0').filter(Boolean);
const untracked=git(['ls-files','--others','--exclude-standard','-z','--',...roots],root).split('\0').filter(Boolean);
const all=[...new Set([...changed,...untracked])].sort((a,b)=>a.localeCompare(b,'en'));
const applicable=path=>/\.(tsx?|[cm]?js|jsx|css|java)$/u.test(path)&&!/\.(test|spec)\./u.test(path);
const files=all.filter(applicable),excluded=all.filter(path=>!applicable(path)),fingerprints=[],findings=[];
for(const path of files){
 const filename=resolve(root,path),rel=relative(root,filename),actual=relative(root,realpathSync(filename));
 if(rel==='..'||rel.startsWith(`..${sep}`)||actual!==rel||!lstatSync(filename).isFile())throw new Error(`OQE_UNSAFE_SOURCE ${basename(path)}`);
 const text=readFileSync(filename,'utf8');fingerprints.push([path,digest(text)]);
 const existed=git(['ls-tree','--name-only',base,'--',path],root).trim()===path;
 const before=existed?analyzeAstro(path,git(['show',`${base}:${path}`],root)):[];
 const hunks=existed?git(['diff','--no-ext-diff','--unified=0',base,'--',path],root).split('\n').map(line=>/^@@ .* \+(\d+)(?:,(\d+))? @@/u.exec(line)).filter(Boolean).map(m=>({start:Number(m[1]),end:Number(m[1])+Number(m[2]??1)-1})).filter(x=>x.end>=x.start):[{start:1,end:text.split('\n').length}];
 findings.push(...classify(before,analyzeAstro(path,text),hunks));
}
const dependencyRun=spawnSync(pythonPath,['scripts/oqe/dependencies.py','--base',base,...(process.env.GITHUB_ACTIONS==='true'?['--ci']:[])],{cwd:root,env:process.env,encoding:'utf8',stdio:['ignore','pipe','inherit'],timeout:3600000});
let dependencies;
try{dependencies=JSON.parse(dependencyRun.stdout??'')}catch{dependencies={status:'FAIL',error:'OQE_DEPENDENCY_RECEIPT_MISSING'}}
const out=receipt({base,head,fingerprint:digest(JSON.stringify(fingerprints)),files,findings,supportedRules:rules,excluded,scope:'CHANGED_ASTRO_AND_TOOLING_TS_JS_CSS_JAVA',limitations:['TS/JS same-file clone, factory scope, function line count and branch heuristic; CSS/Java module line count only. Dependency manifest integrity runs every time; local dependency-input changes require fresh strict resolution.','Not full Sonar, security, cross-file duplication, test coverage or runtime certification. Existing independent gates remain.'],durationMs:Math.round(performance.now()-start)});
out.dependencies=dependencies;
const mappingRun=spawnSync(process.execPath,['scripts/astro-mapping.mjs','--verify'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','inherit'],timeout:120000});
out.mapping={status:mappingRun.status===0?'PASS':'FAIL',summary:mappingRun.stdout?.trim()||'Mapping verification did not complete'};
if(mappingRun.status!==0)out.status='FAIL';
if(dependencyRun.status!==0||dependencies.status!=='PASS_SCOPED')out.status='FAIL';
console.log(JSON.stringify(out,null,2));if(out.status==='FAIL')process.exitCode=1;
