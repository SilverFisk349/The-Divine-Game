// Build only distributable files; do not copy source, Git history, migrations or internal documents.
import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {minify} from 'terser';
const out='dist';
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
let html=await readFile('index.html','utf8');
const copyright='© 2026 Jonas Nilvén · The Divine Game. All rights reserved.';
const pattern=/<script(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script>/gi;
const matches=[...html.matchAll(pattern)];
if(matches.length!==1)throw Error('Expected exactly one inline gameplay script');
const m=matches[0];
const result=await minify(m[2],{ecma:2022,compress:{passes:1,keep_fargs:true},mangle:{toplevel:false},format:{comments:false,inline_script:true},sourceMap:false});
if(!result.code)throw Error('JavaScript minification returned no code');
const compiled='/* '+copyright+' */\n'+result.code;
html=html.slice(0,m.index)+'<script'+m[1]+'>'+compiled+'</script>'+html.slice(m.index+m[0].length);
const normalize=x=>x.replace(/\r\n?/g,'\n');
const script=[...html.matchAll(pattern)].map(x=>normalize(x[2])).join('\n');
const styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(x=>normalize(x[1])).join('\n');
const version=html.match(/<span class="version">([^<]+)<\/span>/)?.[1];
if(!version)throw Error('Missing version');
const source=script+'\n'+styles+'\n'+version;
let a=2166136261,b=5381;for(let i=0;i<source.length;i++){const n=source.charCodeAt(i);a=Math.imul(a^n,16777619);b=(Math.imul(b,33)^n)>>>0}
const fingerprint=source.length+'-'+(a>>>0).toString(16)+'-'+b.toString(16);
await writeFile(out+'/index.html',html);
for(const file of ['manifest.webmanifest','sw.js','icon-192.png','icon-512.png','privacy.html','terms.html','COPYRIGHT.txt','account-test'])await cp(file,out+'/'+file,{recursive:true});
await writeFile(out+'/build.json',JSON.stringify({version,fingerprint}));
await writeFile(out+'/_headers','/build.json\n  Cache-Control: no-store\n/index.html\n  Cache-Control: no-cache\n/\n  Cache-Control: no-cache\n/sw.js\n  Cache-Control: no-cache\n/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n');
console.log('Built',version, fingerprint, 'bytes:',Buffer.byteLength(html));
