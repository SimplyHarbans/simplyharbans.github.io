// Canonical framework source and builds remain in this repository. The Spring
// app receives a small, deterministic set of same-origin runtime assets.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const options=process.argv.slice(2);
const check=options.includes('--check');
const targetArg=options.find(value=>value!=='--check');
if(options.filter(value=>value!=='--check').length>1)throw Error('Use sync-spring.mjs [target-directory] [--check].');
const source=fileURLToPath(new URL('.',import.meta.url));
const target=targetArg?resolve(targetArg):fileURLToPath(new URL('../../studio-schedule-approvals/intake/src/main/resources/static/comparison/',import.meta.url));
const files=[
 'index.html','shell.mjs','workspace.css',
 'source/shared/protocol.mjs','source/shared/handoff.mjs','source/shared/invoice.mjs','source/shared/money.mjs','source/shared/theme.css',
 'booking/index.html','booking/panel.js','booking/panel.css',
 'invoice/index.html','invoice/main.js','invoice/styles.css','invoice/3rdpartylicenses.txt',
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest={schema:'timbre.comparison-build.v2',canonical:'SimplyHarbans/simplyharbans.github.io/studio-workspace',runtime:'staff',files:[]};
for(const path of files){
 const original=await readFile(resolve(source,path));
 let bytes=original;
 if(path.endsWith('.html')){
  let html=original.toString('utf8');
  if(!html.includes('name="comparison-runtime" content="public"'))throw Error('Missing runtime marker in '+path);
  html=html.replace('name="comparison-runtime" content="public"','name="comparison-runtime" content="staff"');
  if(path==='index.html'){
   html=html.replace('href="../">Back to portfolio','href="../workspace/">Back to studio workspace')
    .replace('href="../desk/">Return to the desk','href="../workspace/">Return to staff workspace')
    .replace(/\s*<link\b[^>]*href="\.\.\/assets\/branding\/[^"]+"[^>]*>/g,'')
    .replace(/<img\b[^>]*src="\.\.\/assets\/branding\/[^"]+"[^>]*>/g,'')
    .replace(/\s*<p class="release-case">[\s\S]*?<\/p>/,'');
  }
  bytes=Buffer.from(html);
 }
 const destination=resolve(target,path);
 if(check){if(!(await readFile(destination)).equals(bytes))throw Error('Runtime copy differs: '+path);}
 else {await mkdir(dirname(destination),{recursive:true});await writeFile(destination,bytes);}
 manifest.files.push({path,sourceSha256:sha(original),sha256:sha(bytes)});
}
const metadata=Buffer.from(JSON.stringify(manifest,null,2)+'\n');
const manifestPath=resolve(target,'build-manifest.json');
if(check){if(!(await readFile(manifestPath)).equals(metadata))throw Error('Build manifest differs.');}
else await writeFile(manifestPath,metadata);
console.log((check?'Verified ':'Synced ')+files.length+' comparison runtime assets and their SHA-256 manifest.');
