/* Build a deterministic, source-only static package; never copy local user data. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root=path.resolve(__dirname,'..'), out=path.join(root,'dist');
const roots=['index.html','v2.html','team-planner.html','.nojekyll','ATTRIBUTION.md','THIRD_PARTY_NOTICES.md'];
function walk(p){return fs.readdirSync(path.join(root,p),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);}
const assets=walk('assets').filter(f=>/\.(js|css|svg|txt)$/.test(f)&&!f.endsWith('utilities.input.css'));
const list=[...roots,...assets].sort();
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const file of list){const target=path.join(out,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
for(const file of ['index.html','v2.html','team-planner.html']){
 const text=fs.readFileSync(path.join(out,file),'utf8');
 for(const m of text.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)){
  m[1] = m[1].split('?')[0];
  if(/^(?:https?:|data:|mailto:|tel:|\/\/)/.test(m[1]))continue;
  if(m[1].startsWith('/'))throw Error('Absolute asset path would break project subpath: '+m[1]);
  if(!fs.existsSync(path.join(out,m[1])))throw Error('Missing static dependency: '+m[1]);
 }
}
const manifest=Object.fromEntries(list.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.join(out,file))).digest('hex')]));
fs.writeFileSync(path.join(out,'build-manifest.json'),JSON.stringify({version:3,files:manifest},null,2)+'\n');
console.log(`Built ${list.length} allowlisted static files. Relative resource paths verified. No source tests, local media or Git metadata included.`);
