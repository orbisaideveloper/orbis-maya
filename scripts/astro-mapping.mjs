import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {platform} from 'node:os'
import ts from 'typescript'

const [mode='--verify']=process.argv.slice(2)
if(!['--write','--verify'].includes(mode))throw new Error('Use --write or --verify')
const registry=JSON.parse(fs.readFileSync('quality/astro-domain-registry.json','utf8'))
const gitCandidates=platform()==='win32'?['C:/Program Files/Git/bin/git.exe']:['/usr/bin/git','/bin/git','/usr/local/bin/git','/data/data/com.termux/files/usr/bin/git']
const git=gitCandidates.find(candidate=>fs.existsSync(candidate))
if(!git)throw new Error('Trusted Git executable not installed in an approved location')
const compare=(a,b)=>a.localeCompare(b,'en')
const paths=execFileSync(git,['ls-files','-z'],{encoding:'utf8',env:{...process.env,PATH:'/usr/bin:/bin'}}).split('\0').filter(Boolean).sort(compare)
const tracked=new Set(paths)
const fail=(message)=>{throw new Error(message)}
const hash=(bytes)=>createHash('sha256').update(bytes).digest('hex')
const matches=(file,pattern)=>pattern.endsWith('/')?file.startsWith(pattern):file===pattern
const isTest=(file)=>/^(tests|e2e)\/.*\.(test|spec)\.[tj]sx?$/.test(file)||/^tests\/test_.+\.py$/.test(file)||/^android\/app\/src\/(androidTest|test)\/.+Test\.java$/.test(file)
const generatedOutputs=new Set(['quality/astro-mapping.json','docs/ASTRO-GENERATED-MAPPING.md'])
const isTarget=(file)=>!isTest(file)&&!generatedOutputs.has(file)
const sourcePaths=paths.filter(isTarget)
const sourceSet=new Set(sourcePaths)
const contractMap=JSON.parse(fs.readFileSync('quality/astro-contract-map.json','utf8'))
const contractIds=new Set()
for(const c of contractMap.contracts){
 if(contractIds.has(c.id))fail('Duplicate contract '+c.id)
 contractIds.add(c.id)
 for(const file of c.clientSources)if(!sourceSet.has(file))fail('Stale contract source: '+c.id+' '+file)
 for(const field of ['route','owner','storage','security','acceptance'])if(typeof c[field]!=='string'||!c[field])fail('Missing contract field '+c.id+' '+field)
}
const ids=new Set()
for(const domain of registry.domains){
 if(ids.has(domain.id))fail('Duplicate domain '+domain.id)
 ids.add(domain.id)
 for(const p of domain.sources)if(!sourcePaths.some(f=>matches(f,p)))fail('Stale source mapping: '+domain.id+' '+p)
 for(const p of domain.tests)if(!tracked.has(p)||!fs.existsSync(p)||!fs.statSync(p).isFile())fail('Stale test mapping: '+domain.id+' '+p)
}
const moduleMap=sourcePaths.map(file=>{
 const domains=registry.domains.filter(d=>d.sources.some(p=>matches(file,p)))
 if(domains.length!==1)fail('Source must have exactly one domain: '+file+' ('+domains.map(d=>d.id).join(', ')+')')
 const data=fs.readFileSync(file)
 return {path:file,domain:domains[0].id,sha256:hash(data)}
})
const ui=[],apiAnchors=[],configAnchors=[]
for(const entry of moduleMap){
 if(!/\.tsx?$/.test(entry.path))continue
 const code=fs.readFileSync(entry.path,'utf8')
 const source=ts.createSourceFile(entry.path,code,ts.ScriptTarget.Latest,true,entry.path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
 if(source.parseDiagnostics.length)fail('TypeScript parse failure in '+entry.path)
 const loc=node=>source.getLineAndCharacterOfPosition(node.getStart(source)).line+1
 const seen=new Map()
 function walk(node){
  if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){
   const tag=node.tagName.getText(source)
   const attrs=node.attributes.properties.filter(ts.isJsxAttribute).map(a=>a.name.getText(source)).sort(compare)
   const isControl=['a','button','input','select','textarea','form','summary','audio','video'].includes(tag)||attrs.some(a=>/^on(?:Click|Change|Submit|KeyDown|Input|PointerDown)$/.test(a))
   if(isControl){
    const signature=hash(node.getText(source).replace(/\s+/g,' ')).slice(0,16)
    const occurrence=(seen.get(signature)??0)+1;seen.set(signature,occurrence)
    ui.push({id:entry.path+':'+signature+':'+occurrence,file:entry.path,line:loc(node),tag,domain:entry.domain,attributes:attrs,evidence:'domain-linked; control-specific runtime proof not inferred'})
   }
  }
  if(ts.isStringLiteralLike(node)&&(/(?:^|\/)api\/v\d+\//.test(node.text)||node.text.startsWith('/api/')))apiAnchors.push({file:entry.path,line:loc(node),domain:entry.domain,path:node.text})
  if(ts.isPropertyAccessExpression(node)&&node.expression.getText(source)==='import.meta.env')configAnchors.push({file:entry.path,line:loc(node),domain:entry.domain,name:node.name.getText(source)})
  ts.forEachChild(node,walk)
 }
 walk(source)
}
const bySource=new Map(moduleMap.map(entry=>[entry.path,entry.domain]))
const tests=paths.filter(isTest).map(file=>{
 const explicit=registry.domains.filter(d=>d.tests.includes(file)).map(d=>d.id)
 const imported=new Set()
 if(/\.tsx?$/.test(file)){
  const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
  function visit(node){
   if(ts.isStringLiteralLike(node)&&node.text.startsWith('.')){
    const stem=path.posix.normalize(path.posix.join(path.posix.dirname(file),node.text))
    for(const candidate of [stem,stem+'.ts',stem+'.tsx',stem+'/index.ts',stem+'/index.tsx'])if(bySource.has(candidate))imported.add(candidate)
   }
   ts.forEachChild(node,visit)
  }
  visit(source)
 }
 const imports=[...imported].sort(compare),domains=[...new Set([...explicit,...imports.map(f=>bySource.get(f))])].sort(compare)
 if(!domains.length)fail('Test lacks explicit or direct source mapping: '+file)
 return {path:file,sha256:hash(fs.readFileSync(file)),explicitDomains:explicit,directSourceAnchors:imports,domains}
})
const manifest={schema:registry.schema,inventoryPolicy:'Static tracked file/JSX/literal API/config inventory, not runtime certification; domain test references and static relative source literals do not mean exact-node PASS.',sources:moduleMap,ui,apiAnchors,configAnchors,tests,domains:registry.domains,externalContracts:registry.externalContracts,contractMap}
const generated=JSON.stringify(manifest,null,2)+'\n'
const md=['# Orbis Astro — generated source mapping','', 'This is a deterministic source inventory, not a claim of 100% product testing. No actual customer, Central account, Khata data or hosted DB is used.','',
 '## Inventory','',`- ${moduleMap.length} tracked source/config/asset/governance/document files mapped to one explicit domain.`,`- ${ui.length} static interactive JSX anchors (dynamic/runtime controls and native interactions require separate acceptance).`,`- ${apiAnchors.length} static API string anchors; computed/template URLs require review against the contract.`,`- ${configAnchors.length} public configuration references.`,`- ${tests.length} test files inventoried; ${tests.filter(x=>x.domains.length>0).length} domain-linked by explicit reference and/or direct source anchors, ${tests.filter(x=>x.domains.length===0).length} unlinked.`,'','## Domain mapping','', '| Domain | Files | UI anchors | Linked test files | Safety contract |','|---|---:|---:|---:|---|',...registry.domains.map(d=>`| ${d.id} | ${moduleMap.filter(f=>f.domain===d.id).length} | ${ui.filter(f=>f.domain===d.id).length} | ${tests.filter(f=>f.domains.includes(d.id)).length} | ${d.contract} |`),'','## Cross-repository contract anchors','',...registry.externalContracts.map(c=>`- **${c.owner}** candidate tree \`${c.candidateTree}\`: ${c.scope}. ${c.evidence}`),'','## Data/API/security/native contract map','','| ID | Boundary | Route | Owner | Storage | Security | Acceptance |','|---|---|---|---|---|---|---|',...contractMap.contracts.map(c=>`| ${c.id} | ${c.boundary} | ${c.route} | ${c.owner} | ${c.storage} | ${c.security} | ${c.acceptance} |`),'','## Evidence and limitations','','- Each listed source file/test has a SHA-256 in quality/astro-mapping.json. A rename, source change or test change requires regeneration and review.','- Static UI anchors are selectors for later control-level real execution. Domain linking is not one-to-one test verification.','- Every tracked path is inventoried as a domain file or test, except the two generated outputs (verified byte-for-byte). New roots or unlinked test files fail closed. Governance/document paths are traceability, not runtime coverage.','- Browser E2E, exact coverage, native physical tests, hosted association/deletion, retention/purge, signing, release are separate evidence gates. No synthetic pass substitutes for real acceptance.','- Khata is a different product. Do not copy its databases, credentials, accounting code, production settings or receipts.',''].join('\n')
const outputs=[['quality/astro-mapping.json',generated],['docs/ASTRO-GENERATED-MAPPING.md',md]]
for(const [file,content] of outputs){
 if(mode==='--write')fs.writeFileSync(file,content)
 else if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==content)fail('Mapping drift: '+file+' — review source and regenerate using npm run mapping:update')
}
console.log('Astro mapping '+(mode==='--verify'?'verified':'generated')+': '+sourceSet.size+' files, '+ui.length+' static UI anchors, '+apiAnchors.length+' API anchors, '+tests.length+' tracked tests. Runtime certification separate.')
