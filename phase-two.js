/* Phase II: temple legacy, champion architecture and the brick construction gate.
 * Loaded before the main game script. No per-frame network requests.
 */
const templeKinds=[
 ['Floor',3,1,5,0],['Wall',2,2,8,1],['Roof',3,2,4,3],['Pillar',1,3,4,2],['Tower',2,4,2,1],
 ['Door',1,2,2,2],['Window',1,1,3,2],['Steps',2,1,2,0],['Statue',1,2,2,4],['Banner',1,2,2,4]
];
const templePalettes=[
 ['Oak','#ad8b60','#654b35','#e3c995'],['Limestone','#b4b4a2','#77786c','#e8dfbc'],
 ['Iron','#87959b','#4e626c','#d5e4dc'],['Azure','#6296b4','#3c526c','#b8e5f4'],
 ['Moss','#77917a','#415e50','#bfdb9d'],['Ember','#a65e47','#6d3b32','#ffd182'],
 ['Ivory','#d5c6a3','#8b795d','#fff1c9'],['Obsidian','#625a79','#342c46','#c4a4f6'],
 ['Royal','#a383ba','#5d4778','#f2d49b'],['Divine','#d5ab55','#805a2b','#fff2ae']
];
const templeGridW=12,templeGridH=10,templeMaxParts=46;
const templeSanctuaryKinds=[["Sanctuary pediment",10,3,3],["Limestone column",1,4,2],["Bronze arched gate",2,3,2],["Limestone plinth",5,1,0],["Sanctuary steps",4,1,4],["Sanctuary window",1,2,2]];
function templePart(id){
 if(!Number.isInteger(id)||id<0||id>=106)return null;
 if(id>=100){const [name,w,h,layer]=templeSanctuaryKinds[id-100];return {id,k:id-90,v:1,name,w,h,count:0,layer,colors:templePalettes[1].slice(1)};}
 const k=Math.floor(id/10),v=id%10,kind=templeKinds[k],palette=templePalettes[v];
 return {id,k,v,name:palette[0]+' '+kind[0],w:kind[1],h:kind[2],count:kind[3],layer:kind[4],colors:palette.slice(1)};
}
function templeInventory(entry,base=templeStandardParts()){
 const style=Math.max(0,Math.min(1023,Number(entry?.graveStyle)||0))|0;
 const unlocks=Math.max(0,Math.min(15,Number(entry?.templeUnlocks)||0))|0;
 const palettePool=[5,...[6,7,8,9].filter((_,i)=>unlocks&(1<<i))];
 const result=new Map();
 for(let k=0;k<10;k++){
  const strength=(style>>(2*(k%5)))&3;
  const basic=(k+strength)%5;
  const alt=palettePool[(k+strength)%palettePool.length];
  for(const [v,n] of [[basic,templeKinds[k][3]],[alt,Math.max(1,Math.ceil(templeKinds[k][3]/2))]])result.set(k*10+v,n);
 }
 const counts=new Map();for(const p of base)counts.set(p.id,(counts.get(p.id)||0)+1);
 for(const [id,n] of counts)result.set(id,Math.max(n,result.get(id)||0));
 return result;
}
function templePartSize(p){const d=templePart(p.id);return !d?null:p.r%2?{w:d.h,h:d.w}:{w:d.w,h:d.h};}
function templeDepth(p){return p.z??Math.min(2,Math.max(0,templePart(p.id).layer-1));}
function templePaintOrder(a,b){return templeDepth(a)-templeDepth(b)||templePart(a.id).layer-templePart(b.id).layer;}
function templeValidPlacement(p){
 const d=templePart(p?.id);
 if(!d||(Object.hasOwn(p,'z')&&(!Number.isInteger(p.z)||p.z<0||p.z>2))||!Number.isInteger(p.x)||!Number.isInteger(p.y)||!Number.isInteger(p.r)||p.r<0||p.r>3)return false;
 const z=templePartSize(p);
 return p.x>=0&&p.y>=0&&p.x+z.w<=templeGridW&&p.y+z.h<=templeGridH;
}
function templeValidDesign(parts,entry=null,base=templeStandardParts()){
 if(!Array.isArray(parts)||parts.length>templeMaxParts||parts.some(p=>!templeValidPlacement(p)))return false;
 const inventory=entry?templeInventory(entry,base):null, used=new Map(), spots=new Set();
 for(const p of parts){
  used.set(p.id,(used.get(p.id)||0)+1);
  if(inventory&&used.get(p.id)>(inventory.get(p.id)||0))return false;
  const key=[p.id,p.x,p.y,p.r,templeDepth(p)].join(':');if(spots.has(key))return false;spots.add(key);
 }
 return true;
}
function templeCompleteDesign(parts){
 if(!templeValidDesign(parts)||parts.length<8)return false;
 const boxes=parts.map(p=>{const z=templePartSize(p);return {x:p.x,y:p.y,r:p.x+z.w,b:p.y+z.h};});
 const ground=boxes.findIndex(b=>b.b===templeGridH);if(ground<0)return false;
 const seen=new Set([ground]),queue=[ground];
 while(queue.length){const a=boxes[queue.pop()];for(let i=0;i<boxes.length;i++){
  if(seen.has(i))continue;const b=boxes[i],dx=Math.min(a.r,b.r)-Math.max(a.x,b.x),dy=Math.min(a.b,b.b)-Math.max(a.y,b.y);
  if(dx>=0&&dy>=0&&(dx>0||dy>0)){seen.add(i);queue.push(i);}
 }}
 return seen.size===parts.length;
}
function templeStandardParts(){return [{"id":103,"x":1,"y":9,"r":0},{"id":103,"x":6,"y":9,"r":0},{"id":11,"x":2,"y":5,"r":0},{"id":11,"x":4,"y":5,"r":0},{"id":11,"x":6,"y":5,"r":0},{"id":11,"x":8,"y":5,"r":0},{"id":11,"x":2,"y":7,"r":0},{"id":11,"x":4,"y":7,"r":0},{"id":11,"x":6,"y":7,"r":0},{"id":11,"x":8,"y":7,"r":0},{"id":101,"x":1,"y":5,"r":0},{"id":101,"x":4,"y":5,"r":0},{"id":101,"x":7,"y":5,"r":0},{"id":101,"x":10,"y":5,"r":0},{"id":102,"x":5,"y":6,"r":0},{"id":105,"x":3,"y":6,"r":0},{"id":105,"x":8,"y":6,"r":0},{"id":100,"x":1,"y":2,"r":0},{"id":104,"x":4,"y":9,"r":0}];}
function templeEditorBase(active){return active&&templeValidDesign(active.parts)&&active.parts.length?active.parts.map(p=>({...p})):templeStandardParts();}
function templePaintPart(c,p,cell){
 const d=templePart(p.id);if(!d)return;const [a,b,h]=d.colors,w=d.w*cell,hh=d.h*cell;
 c.save();c.translate((p.x+.5*templePartSize(p).w)*cell,(p.y+.5*templePartSize(p).h)*cell);c.rotate(p.r*Math.PI/2);c.translate(-w/2,-hh/2);
 const box=(x,y,ww,ht,color)=>{c.fillStyle=color;c.fillRect(x,y,ww,ht);};
 const shape=(pts,color)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=b;c.lineWidth=Math.max(.55,cell*.075);c.stroke();};
 const border=()=>{c.strokeStyle=b;c.lineWidth=Math.max(.55,cell*.075);c.strokeRect(.3,.3,w-.6,hh-.6);};
 if(d.id===100){
  const pts=[[0,hh*.93],[w/2,0],[w,hh*.93]];shape(pts,'#4e686b');
  shape([[w*.08,hh*.9],[w/2,hh*.15],[w*.92,hh*.9]],'#b1ac95');
  shape([[w*.18,hh*.84],[w/2,hh*.27],[w*.82,hh*.84]],'#6b746c');
  const x=w/2,y=hh*.6,s=cell*.58;
  shape([[x,y-s],[x+s*.24,y-s*.24],[x+s,y],[x+s*.24,y+s*.24],[x,y+s],[x-s*.24,y+s*.24],[x-s,y],[x-s*.24,y-s*.24]],'#e4bd70');
  box(0,hh*.91,w,hh*.09,'#c6af7c');box(w*.02,hh*.87,w*.96,hh*.045,'#e1d4b5');
 }else if(d.id===101){
  const g=c.createLinearGradient(w*.08,0,w*.92,0);g.addColorStop(0,'#eee4c9');g.addColorStop(.55,'#c8bda2');g.addColorStop(1,'#958a77');
  box(w*.18,hh*.12,w*.64,hh*.76,g);for(const q of [.32,.48,.64])box(w*q,hh*.14,w*.045,hh*.7,'#a99d87');
  box(0,0,w,hh*.09,'#dcd0b6');box(w*.08,hh*.09,w*.84,hh*.045,'#afa28b');box(0,hh*.89,w,hh*.07,'#b4a78d');box(0,hh*.96,w,hh*.04,'#e1d5b9');
 }else if(d.id===102){
  const arch=(inset,fill)=>{c.beginPath();c.moveTo(inset,hh);c.lineTo(inset,w*.52);c.arc(w/2,w*.52,w/2-inset,Math.PI,0);c.lineTo(w-inset,hh);c.closePath();c.fillStyle=fill;c.fill();};
  arch(0,'#655749');arch(w*.10,'#c5b398');arch(w*.18,'#46382d');box(w*.22,w*.6,w*.56,hh-w*.6,'#765b42');box(w*.49,w*.6,w*.035,hh-w*.6,'#3f3329');for(const q of [.34,.65]){c.beginPath();c.arc(w*q,hh*.68,cell*.07,0,Math.PI*2);c.fillStyle='#e4be6c';c.fill();}
 }else if(d.id===103){
  shape([[w*.04,0],[w*.96,0],[w,hh*.75],[0,hh*.75]],'#a59b85');box(0,hh*.75,w,hh*.25,'#726b60');box(w*.04,hh*.1,w*.92,hh*.15,'#e1d5b9');
 }else if(d.id===104){
  for(let n=0;n<3;n++){const ww=w*(.6+n*.2);box((w-ww)/2,n*hh/3,ww,hh/3,n%2?'#b3a68e':'#d9cdb2');box((w-ww)/2,(n+1)*hh/3-hh*.06,ww,hh*.06,'#918572');}
 }else if(d.id===105){
  shape([[w*.05,hh],[w*.05,hh*.2],[w*.5,0],[w*.95,hh*.2],[w*.95,hh]],'#665745');
  shape([[w*.2,hh*.88],[w*.2,hh*.28],[w*.5,hh*.12],[w*.8,hh*.28],[w*.8,hh*.88]],'#b8d4cd');box(w*.46,hh*.23,w*.08,hh*.66,'#665745');
 }else if(d.k===0||d.k===1){box(0,0,w,hh,a);border();for(let j=1;j<(d.k===0?3:4);j++){box(0,hh*j/(d.k===0?3:4),w,cell*.045,b);for(let i=1;i<3;i++)box(w*i/3+(j%2?cell*.16:0),hh*(j-1)/4,cell*.035,hh/4,b)}box(0,0,w,cell*.08,h);}
 else if(d.k===2){shape([[0,hh],[w/2,0],[w,hh]],a);shape([[0,hh],[w/2,0],[w*.42,hh*.65],[w*.15,hh]],h);box(0,hh*.88,w,hh*.12,b);}
 else if(d.k===3){box(w*.23,hh*.1,w*.54,hh*.8,a);box(w*.32,hh*.13,w*.12,hh*.75,h);box(w*.05,0,w*.9,hh*.12,b);box(w*.05,hh*.88,w*.9,hh*.12,b);}
 else if(d.k===4){box(w*.18,hh*.26,w*.64,hh*.74,a);shape([[0,hh*.3],[w/2,0],[w,hh*.3]],b);box(w*.38,hh*.48,w*.24,hh*.26,h);box(w*.12,hh*.9,w*.76,hh*.1,b);}
 else if(d.k===5){shape([[0,hh],[0,hh*.35],[w*.2,hh*.08],[w*.8,hh*.08],[w,hh*.35],[w,hh]],b);box(w*.13,hh*.34,w*.74,hh*.66,a);box(w*.76,hh*.67,w*.12,cell*.1,h);}
 else if(d.k===6){shape([[0,hh],[0,hh*.3],[w*.5,0],[w,hh*.3],[w,hh]],b);box(w*.18,hh*.37,w*.64,hh*.48,h);box(w*.46,hh*.34,w*.08,hh*.55,b);}
 else if(d.k===7){for(let j=0;j<4;j++){const ww=w*(.4+j*.2);box((w-ww)/2,hh*j/4,ww,hh/4,a);box((w-ww)/2,hh*(j+1)/4-cell*.045,ww,cell*.045,b);}}
 else if(d.k===8){box(w*.03,hh*.86,w*.94,hh*.14,b);shape([[w*.2,hh*.85],[w*.35,hh*.32],[w*.65,hh*.32],[w*.8,hh*.85]],a);c.beginPath();c.arc(w*.5,hh*.17,w*.24,0,Math.PI*2);c.fillStyle=h;c.fill();box(w*.48,hh*.38,w*.08,hh*.36,h);}
 else {box(w*.03,0,w*.09,hh,b);shape([[w*.12,hh*.06],[w,hh*.06],[w,hh*.7],[w*.56,hh*.51],[w*.12,hh*.72]],a);shape([[w*.56,hh*.12],[w*.68,hh*.29],[w*.56,hh*.48],[w*.44,hh*.29]],h);}
 c.restore();
}
function templePaintDesign(c,parts,cell,editDepth=null){
 const ordered=parts.slice().sort(templePaintOrder);
 for(const p of ordered){c.save();if(editDepth!==null&&templeDepth(p)>editDepth)c.globalAlpha*=.28;templePaintPart(c,p,cell);c.restore();}
}
function templeLatestFallen(){
 if(accountMode!=='account')return null;
 return readGraveyard().slice().sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0)||String(b.id).localeCompare(String(a.id)))[0]||null;
}
function templeInitialInheritance(){const latest=templeLatestFallen();if(!latest||latest.templeClaimed)return null;const entries=readGraveyard(),e=entries.find(x=>x.id===latest.id);if(!e)return null;e.templeClaimed=true;gameStorage.setItem(GRAVEYARD_KEY,JSON.stringify(entries));return passiveSkillDef(e.templeOffered)?e.templeOffered:null;}
function templeUnlockMask(hero){const a=hero.achievements||{};return ((a['houses:5']||a['population:10'])?1:0)|((a.firstBoss||a['kills:100'])?2:0)|((a['rarity:epic']||a['zone:1'])?4:0)|((a['rarity:legendary']||a['kills:1000'])?8:0);}
function templeInherited(p){return Array.isArray(p?.houses)&&specialHouse(p,'temple')&&passiveSkillDef(p.templeInherited)?p.templeInherited:null;}
function templeEffectivePassives(p){
 const ids=(p?.passiveSlots||[]).filter(id=>id&&id!==p.templeOffered);
 const inherited=p&&templeInherited(p);if(inherited&&!ids.includes(inherited))ids.push(inherited);
 return ids;
}
function templeBlocked(p,id){return !!(p&&id&&(p.templeOffered===id||p.templeInherited===id));}
function templeName(p){
 const a=p?.templeAppearance;
 return a?.name?'Temple of '+a.name:'Temple';
}
function templeStructure(p){return p?.houses?.find(h=>h.job==='temple')||null;}
function templeSyncChampion(p,entries){
 const h=templeStructure(p);if(!h||!Array.isArray(entries))return;
 const champ=entries[0];
 // A ranking change is not a publication. Only the server's last finalized temple can trigger construction.
 if(champ&&!Object.hasOwn(champ,'templeActive'))return false;
 const ready=champ?.templeActive;
 const a=ready&&typeof ready.id==='string'&&typeof ready.name==='string'?{id:ready.id,name:ready.name,parts:templeValidDesign(ready.parts)&&ready.parts.length?ready.parts:null}:{id:'',name:'',parts:null};
 const equal=(x,y)=>x?.id===y.id&&x?.name===y.name&&JSON.stringify(x?.parts||null)===JSON.stringify(y.parts);
 if(h.ready){const changed=!equal(p.templeAppearance,a)||!!p.templeRenovation;if(p.templeRenovation)templeCancelRenovation(p);if(changed)p.templeAppearance=a;return changed;}
 if(equal(p.templeRenovation?.appearance,a))return false;
 if(equal(p.templeAppearance,a)){if(p.templeRenovation){templeCancelRenovation(p);return true;}return false;}
 if(!p.templeAppearance){p.templeAppearance=a;return true;}
 p.templeRenovation={id:uid(),kind:'temple',elapsed:0,duration:9,appearance:a};return true;
}
function templeCancelRenovation(p){
 const id=p.templeRenovation?.id;p.templeRenovation=null;
 if(typeof townScene!=='undefined'&&townScene?.owner===p&&townScene.homeBuild?.id===id){for(const v of townScene.actors.values())if(v.group==='homeBuild'){v.buildPoint=null;townIdle(v,townScene.last);}townScene.homeBuild=null;}
}
function templePendingChampion(){
 if(accountMode!=='account'||!accountId)return null;
 const champ=currentSharedGraveyard()?.[0];if(!champ||champ.templeDecisionReady!==false)return null;
 const entry=readGraveyard().find(e=>graveyardPublicId(accountId,e.id)===champ.id);
 return entry?{finalRankConfirmed:true,finalRank:1,owner:accountId,publicId:champ.id}:null;
}
function templeOfferOptions(p){
 const equipped=new Set(p.passiveSlots||[]);
 return [...new Set(p.learnedSkills||[])].filter(id=>passiveSkillDef(id)&&!equipped.has(id)&&id!==p.templeInherited);
}
function templeSkillSquare(id,active){
 const d=passiveSkillDef(id),label=active?'Active Skill':'Offer Skill',action=active?'templeActive':'templeOffer';
 return '<div class="temple-skill-column">'+(active?'<div class="temple-skill-heading"><b>'+label+'</b><button type="button" class="temple-info" data-act="templeInfo" aria-label="How the temple works">ⓘ</button></div>':'<b>'+label+'</b>')+'<button type="button" class="skill-tile passive-tile temple-skill-square '+(d?'on':'empty')+'" data-act="'+action+'" aria-label="'+esc(label+': '+(d?d.name:'Empty'))+'"'+(active&&!d?' disabled':'')+'>'+(active&&d?'<span class="temple-slot-lock" aria-hidden="true">🔒</span>':'')+'<span class="skill-symbol magic" aria-hidden="true">'+(d?esc(d.icon||'✧'):active?'✧':'+')+'</span><b>'+(d?esc(d.name):'Empty')+'</b></button></div>';
}
function templeRefreshHomeButton(){
 if(screen!=='home')return;
 const root=document.getElementById('pendingTempleHome');if(!root)return;
 const champ=templePendingChampion();root.innerHTML=champ?btn("You're #1 – Design Your Temple!",'templeFinishChampion','primary'):'';
 root.hidden=!champ;
}
function templeMarkup(p){
 return '<div class="house-detail stack"><div class="row spread">'+templeResidentMarkup(p)+btn('×','closeHouse','small ghost')+'</div>'+
 '<div class="temple-skill-slots">'+templeSkillSquare(p.templeOffered,false)+templeSkillSquare(templeInherited(p),true)+'</div>'+
 (templePendingChampion()?btn('Finish your champion temple','templeFinishChampion','primary'):'')+'<button disabled>Upgrade building · Coming soon</button></div>';
}
function templeContextValid(p,houseId){
 return !!(p&&p===state&&!p.run&&screen==='camp'&&selectedHouse===houseId&&specialHouse(p,'temple')?.id===houseId);
}
function templeSetOffer(p,id,houseId){
 if(!templeContextValid(p,houseId)||id!==null&&!templeOfferOptions(p).includes(id))return false;
 p.templeOffered=id;
 p.hp=Math.min(p.hp,maxHP());p.mp=Math.min(p.mp,maxMP());refreshSettlement();
 if(tab==='skills'&&$('sideContent'))$('sideContent').innerHTML=skillPanel();
 return true;
}
function templeOpenInfoDialog(){
 if(!state||screen!=='camp'||selectedHouse!==specialHouse(state,'temple')?.id||document.querySelector('.temple-info-dialog[open]'))return;
 const dialog=document.createElement('dialog');
 dialog.className='game-dialog temple-info-dialog';
 dialog.setAttribute('aria-label','How the temple works');
 dialog.innerHTML='<div class="stack"><div class="row spread"><h2>The Temple</h2><button type="button" data-temple-close class="ghost close-dialog" aria-label="Close">×</button></div><p>With three villagers working here, your previous character’s offered passive skill is active without using a skill slot.</p><p>Offer an unused passive skill to pass it on to your next character. You cannot use it yourself while it is offered.</p></div>';
 dialog.addEventListener('click',e=>{
  if(e.target.closest('[data-temple-close]')){dialog.close();return;}
  if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}
 });
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.appendChild(dialog);dialog.showModal();
}
function templeOpenSkillDialog(active){
 const p=state,houseId=selectedHouse;
 if(!templeContextValid(p,houseId)||document.querySelector('.temple-skill-dialog[open]'))return;
 const id=templeInherited(p),d=passiveSkillDef(id);
 if(active&&!d)return;
 const dialog=document.createElement('dialog');
 dialog.className='game-dialog skill-detail-dialog temple-skill-dialog';
 dialog.setAttribute('aria-label',active?'Passive Skill':'Offer Skill');
 const close='<button type="button" data-temple-close class="ghost close-dialog" aria-label="Close">×</button>';
 if(active){
  const details=passiveSkillDetailsBody(id),summary=d.summary||d.description||'';
  dialog.innerHTML='<div class="stack"><div class="skill-detail-header"><span class="skill-symbol magic">'+esc(d.icon||'✧')+'</span><div><div class="eyebrow">Passive Skill</div><h2>'+esc(d.name)+'</h2>'+destinySkillTag(id)+'</div>'+close+'</div>'+skillFlavorMarkup(id)+(summary&&!details.includes(esc(summary))?'<p>'+esc(summary)+'</p>':'')+details+'</div>';
 }else{
  const ids=templeOfferOptions(p);
  dialog.innerHTML='<div class="stack"><div class="row spread"><h2>Offer Skill</h2>'+close+'</div><div class="temple-offer-list">'+
   (p.templeOffered?'<button type="button" class="temple-offer-row" data-temple-empty><span class="skill-symbol magic">−</span><div><b>Empty</b><small>Remove offering</small></div></button>':'')+
   ids.map(id=>{const d=passiveSkillDef(id),selected=id===p.templeOffered;return '<button type="button" class="temple-offer-row'+(selected?' chosen':'')+'" data-temple-choice="'+esc(id)+'"><span class="skill-symbol magic">'+esc(d.icon||'✧')+'</span><div><b>'+esc(d.name)+(selected?' · ✓':'')+'</b><small>'+esc(d.summary||d.description||'')+'</small></div></button>'}).join('')+
   (!ids.length?'<small>No unequipped passive skills available.</small>':'')+'</div></div>';
 }
 dialog.addEventListener('click',e=>{
  if(e.target.closest('[data-temple-close]')){dialog.close();return;}
  if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();return;}
  if(active)return;
  const choice=e.target.closest('[data-temple-choice],[data-temple-empty]');
  if(!choice)return;
  const value=choice.hasAttribute('data-temple-empty')?null:choice.dataset.templeChoice;
  if(templeSetOffer(p,value,houseId)||!templeContextValid(p,houseId))dialog.close();
 });
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.appendChild(dialog);dialog.showModal();
}
function templeDrawStandard(c,x,y){
 c.save();ellipse(c,x,y+12,43,7,'#172e3480');c.translate(x-42,y-62);templePaintDesign(c,templeStandardParts(),7);c.restore();
 winterRoof(c,[[x-35,y-26],[x,y-48],[x+35,y-26]],true);
}
function templeDraw(c,scene,h,x,y,t){
 const p=scene.owner,ren=!p.homeBuild&&scene.homeBuild?.id===p.templeRenovation?.id&&p.templeRenovation,parts=p.templeAppearance?.parts;
 if(parts&&templeValidDesign(parts)&&parts.length){
  c.save();ellipse(c,x,y+10,43,7,'#172e3480');c.translate(x-42,y-62);templePaintDesign(c,parts,7);c.restore();
 }else templeDrawStandard(c,x,y);
 if(ren){c.save();const q=clamp(ren.elapsed/ren.duration,0,1);for(const xx of [x-43,x+43])line(c,[[xx,y+9],[xx,y-52]],'#b99a69',2);line(c,[[x-44,y-16],[x+44,y-16]],'#b99a69',2);rect(c,x-36,y-69,72,4,'#25352f');rect(c,x-36,y-69,72*q,4,'#d8bc83');c.restore();}
}
const phaseTwoBricksRequired=200;
function phaseTwoRequirements(p){return ['temple','woodcutter','orbHandler'].every(k=>!!specialHouse(p,k));}
function phaseTwoUpdate(p){
 if(!p)return;
 if(Array.isArray(p.houses)&&!templeStructure(p)){p.templeOffered=null;if(p.templeRenovation)templeCancelRenovation(p);p.templeAppearance=null;}
 if(!p.homePhaseTwo&&p.homeUpgraded&&!p.homeBuild&&!p.run&&phaseTwoRequirements(p)){
  p.homePhaseTwo={stage:'building',bricks:0};
  p.homeBuild={id:uid(),kind:'phase2',elapsed:0,duration:14};
 }
 if(!p.homePhaseTwo)return;
 const f=p.homePhaseTwo;
 if(!['building','waiting','finishing','complete'].includes(f.stage))return;
 f.bricks=Math.max(0,Math.min(phaseTwoBricksRequired,Math.floor(Number(f.bricks)||0)));
 if(f.stage==='finishing'&&f.bricks<phaseTwoBricksRequired){f.stage='waiting';if(p.homeBuild?.kind==='phase2finish')p.homeBuild=null;}
 if(f.stage==='waiting'||f.stage==='finishing'||f.stage==='complete'||(f.stage==='building'&&p.homeBuild?.bricksShown)){
  p.bricks=Math.max(0,Math.floor(Number(p.bricks)||0));
  if(f.stage==='waiting'||(f.stage==='building'&&p.homeBuild?.bricksShown)){
   const take=Math.min(phaseTwoBricksRequired-f.bricks,p.bricks);p.bricks-=take;f.bricks+=take;
   if(f.bricks>=phaseTwoBricksRequired&&!p.homeBuild){f.stage='finishing';p.homeBuild={id:uid(),kind:'phase2finish',elapsed:0,duration:10};}
  }
 }
}
function addTownBricks(p,amount){
 if(!p?.homePhaseTwo||(p.homePhaseTwo.stage==='building'&&!p.homeBuild?.bricksShown)||!Number.isSafeInteger(amount)||amount<=0)return false;
 p.bricks=Math.max(0,Math.floor(Number(p.bricks)||0))+amount;phaseTwoUpdate(p);
 if(p===state){if(screen==='camp'&&$('houseMarkers'))refreshSettlement();else save();}
 return true;
}
function phaseTwoBrickMarkup(p){
 if(!p.homePhaseTwo||p.homePhaseTwo.stage==='building'&&!p.homeBuild?.bricksShown)return '';
 return '<span class="settlement-wood'+(p.bricks?'':' empty')+'"><span aria-hidden="true">🧱</span> <b>'+Math.max(0,p.bricks||0)+'</b> bricks</span>';
}
function phaseTwoHomeMarkup(p){
 const f=p.homePhaseTwo;if(!f)return null;
 const status=f.stage==='building'?'Your villagers are upgrading your residence.':f.stage==='waiting'?'Construction is paused until bricks become available.':f.stage==='finishing'?'Your villagers have the materials and are completing construction.':'Your residence has been upgraded.';
 return '<div class="house-detail stack"><div class="row spread"><div><div class="eyebrow">Your residence</div><h3>'+ (f.stage==='complete'?'Your home':'Home under construction')+'</h3></div>'+btn('×','closeHouse','small ghost')+'</div><small>'+status+'</small>'+(f.stage!=='complete'&&(f.stage!=='building'||p.homeBuild?.bricksShown)?'<div class="row spread"><b>Construction</b><b>'+Math.round(phaseTwoProgress(p)*100)+'%</b></div><div class="row spread"><b>🧱 Bricks</b><b>'+f.bricks+' / '+phaseTwoBricksRequired+'</b></div><div class="bar xp"><i style="width:'+(f.bricks/phaseTwoBricksRequired*100)+'%"></i></div>':'')+((f.stage==='waiting'||f.stage==='building'&&p.homeBuild?.bricksShown)&&f.bricks<phaseTwoBricksRequired?'<p style="color:var(--gold);font-weight:650;font-size:13px;line-height:1.45">The developers are still making bricks! Once they&#39;ve gathered enough, bricks will become available in the game. Until then, this upgrade will have to wait.</p>':'')+'</div>';
}
// Phase II residence: rebuild within the original central plot, never remove adjacent houses.
const phaseTwoPauseProgress=.58;
function phaseTwoWorkRatio(b){return b?clamp(b.elapsed/Math.max(1,b.duration-3),0,1):0;}
function phaseTwoDemolishing(p){return p.homePhaseTwo?.stage==='building'&&phaseTwoWorkRatio(p.homeBuild)<.25;}
function phaseTwoProgress(p){
 const f=p.homePhaseTwo,b=p.homeBuild;
 if(!f)return 0;
 if(f.stage==='complete')return 1;
 if(f.stage==='waiting')return phaseTwoPauseProgress;
 if(f.stage==='finishing')return phaseTwoPauseProgress+(1-phaseTwoPauseProgress)*clamp((b?.elapsed||0)/Math.max(1,b?.duration||10),0,1);
 return phaseTwoPauseProgress*phaseTwoWorkRatio(b);
}
function phaseTwoRoof(c,l,r,ridge,top,eave){
 const pts=[[l,eave],[ridge,top],[r,eave],[r-3,eave+3],[l+3,eave+3]];
 poly(c,pts,grad(c,ridge,top,ridge,eave+3,'#b17a50','#6c4033'),'#49362d');
 c.save();c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();
 for(let yy=top+5,row=0;yy<eave+3;yy+=5,row++){
  line(c,[[l,yy],[r,yy]],'#57392e',.7);
  for(let xx=l+(row%2)*4;xx<r;xx+=8){line(c,[[xx,yy-5],[xx-1,yy]],'#694333',.65);line(c,[[xx+1,yy-4],[xx+5,yy-4]],'#c08b5b88',.55);}
 }
 c.restore();line(c,[[l,eave+2],[r,eave+2]],'#3c3028',2.6);line(c,[[l,eave],[ridge,top],[r,eave]],'#96764e',1.3);winterRoof(c,[[l,eave],[ridge,top],[r,eave]],true);
}
function phaseTwoStone(c,l,top,w,h){
 rect(c,l,top,w,h,grad(c,l,top,l+w,top,'#a3a99c','#626b68'));
 c.save();c.beginPath();c.rect(l,top,w,h);c.clip();
 for(let yy=top+6,row=0;yy<top+h;yy+=6,row++){
  line(c,[[l,yy],[l+w,yy]],'#505c58',.75);
  for(let xx=l+(row%2)*6;xx<l+w;xx+=12){line(c,[[xx,yy-6],[xx,yy]],'#56625d',.65);line(c,[[xx+1,yy-5],[xx+8,yy-5]],'#d2d3bb55',.65);}
 }
 c.restore();
}
function phaseTwoWindow(c,x,y,w=8,h=12){
 poly(c,[[x,y+h],[x,y+3],[x+w/2,y],[x+w,y+3],[x+w,y+h]],'#4e3e33','#3b312b');
 poly(c,[[x+1.5,y+h-1.5],[x+1.5,y+4],[x+w/2,y+2],[x+w-1.5,y+4],[x+w-1.5,y+h-1.5]],'#9ab7bf');
 line(c,[[x+w/2,y+2],[x+w/2,y+h-1]],'#65513c',.85);line(c,[[x+1,y+h*.6],[x+w-1,y+h*.6]],'#65513c',.85);
 rect(c,x-1,y+h,w+2,1.8,'#68513c');
}
function phaseTwoTimber(c,l,top,w,h){
 rect(c,l,top,w,h,grad(c,l,top,l+w,top+h,'#e1d6b7','#ada28b'));
 rect(c,l,top,3,h,'#624b37');rect(c,l+w-3,top,3,h,'#624b37');rect(c,l,top+h-3,w,3,'#584333');
 for(let xx=l+16;xx<l+w-5;xx+=17){rect(c,xx,top,2.4,h,'#69503a');line(c,[[xx-13,top+h-3],[xx,top+3]],'#785c42',1.8);}
}
function phaseTwoResidenceArt(c){
 // Main stone storey with a recessed arched door and a side wing.
 ellipse(c,0,13,44,6,'#172e3480');
 phaseTwoStone(c,-31,-32,59,45);
 poly(c,[[28,-32],[39,-27],[39,9],[28,13]],'#737c73','#525c56');
 phaseTwoStone(c,-36,-13,15,26);
 phaseTwoStone(c,23,-25,17,38);
 for(let y=-26;y<9;y+=8){rect(c,-31,y,3,4,'#c6c6ad');rect(c,25,y,3,4,'#777e73');}
 c.beginPath();c.moveTo(-14,12);c.lineTo(-14,-4);c.arc(-6,-4,8,Math.PI,0);c.lineTo(2,12);c.closePath();c.fillStyle='#594334';c.fill();c.strokeStyle='#c2b79a';c.lineWidth=2;c.stroke();
 for(let x=-11;x<2;x+=4)line(c,[[x,-4],[x,11]],'#8b694a',.9);
 ellipse(c,-1,4,1,1,'#e2c481');rect(c,-16,12,20,3,'#a9a58f');
 phaseTwoWindow(c,11,-22,9,13);
 // Overhanging timber-framed floors, balcony and a projecting bay.
 phaseTwoTimber(c,-35,-58,65,27);
 poly(c,[[30,-58],[40,-52],[40,-34],[30,-31]],'#8d806c','#574431');
 phaseTwoWindow(c,-28,-51,9,12);phaseTwoWindow(c,-9,-51,9,12);phaseTwoWindow(c,11,-51,9,12);
 rect(c,-38,-34,73,4,'#553e2d');rect(c,-38,-42,73,2,'#94714c');
 for(let x=-36;x<=34;x+=9){line(c,[[x,-42],[x,-31]],'#74563d',2);line(c,[[x,-30],[x-3,-25]],'#684d38',1.5);}
 phaseTwoTimber(c,23,-48,19,24);phaseTwoWindow(c,29,-43,7,10);rect(c,22,-25,21,3,'#584131');
 // Rear narrow tower, high gables, dormer, roof tiles and chimney.
 phaseTwoTimber(c,-29,-83,24,26);
 phaseTwoRoof(c,-33,-2,-18,-108,-78);
 phaseTwoWindow(c,-21,-76,8,10);
 poly(c,[[-37,-58],[-2,-86],[35,-58]],'#c4b599','#5a4434');
 line(c,[[-2,-86],[-2,-59]],'#634a36',2);
 phaseTwoRoof(c,-42,36,-5,-90,-58);
 rect(c,19,-94,8,23,grad(c,19,-94,27,-71,'#a4a89e','#606a64'));rect(c,17,-96,12,4,'#9b9f91');for(let y=-90;y<-72;y+=5)line(c,[[19,y],[27,y]],'#59625c',.75);
 phaseTwoRoof(c,20,46,34,-66,-44);
 phaseTwoRoof(c,-38,-12,-25,-31,-14);
 phaseTwoTimber(c,-22,-76,15,12);phaseTwoRoof(c,-25,-4,-15,-85,-74);phaseTwoWindow(c,-18,-75,6,8);
 // Covered entrance and front steps.
 poly(c,[[-19,-10],[-6,-24],[7,-10]],'#d0c3a6','#624733');phaseTwoRoof(c,-21,9,-6,-27,-13);
 line(c,[[-18,-12],[-18,10]],'#68503a',2.6);line(c,[[6,-12],[6,10]],'#68503a',2.6);
 rect(c,-18,14,24,2,'#8f9283');
}
function phaseTwoScaffold(c,height){
 const top=-height;
 for(const x of [-47,45]){
  line(c,[[x,15],[x,top-5]],'#614b37',3.3);
  line(c,[[x+1,14],[x+1,top-5]],'#b89564',1.2);
 }
 for(let y=-12;y>=top;y-=19){
  line(c,[[-48,y],[46,y]],'#8b6744',3.2);
  line(c,[[-48,y-1],[46,y-1]],'#c3a277',1);
  line(c,[[-46,y+17],[-31,y]],'#95734e',1.8);line(c,[[45,y+17],[31,y]],'#95734e',1.8);
 }
 for(let y=13;y>top;y-=6)line(c,[[-45,y],[-37,y]],'#b69b70',1.1);
 line(c,[[-46,14],[-46,top]],'#a9895d',1.5);line(c,[[-36,14],[-36,top]],'#a9895d',1.5);
}
function phaseTwoHomeDraw(c,x,y,p,t=0,scene=null){
 const f=p.homePhaseTwo,b=p.homeBuild,progress=phaseTwoProgress(p),q=phaseTwoWorkRatio(b);
 const dismantle=f.stage==='building'&&q<.25,waiting=f.stage==='waiting'||f.stage==='building'&&b?.bricksShown;
 c.save();c.translate(x,y);
 // Fixed horizontal envelope: x=173..269, inside the original home plot.
 c.beginPath();c.rect(-49,-111,98,130);c.clip();
 if(dismantle){
  const k=clamp(q/.25,0,1);
  if(k<.01)playerHomeDraw(c,0,0);
  else{
   c.save();c.beginPath();c.rect(-49,-52+66*k,98,68*(1-k));c.clip();playerHomeDraw(c,0,0);c.restore();
   for(let i=0;i<8;i++){const xx=-35+seed(i+81)*70,yy=8+seed(i+92)*5;line(c,[[xx,yy],[xx+4+seed(i+33)*7,yy-3]],i%2?'#b18c60':'#795b43',2.5);}
  }
 }else{
  const reveal=f.stage==='building'?clamp((q-.25)/.75,0,1)*.58:progress;
  // At the brick gate the masonry and lower timber floor exist, but the upper floor and roof are incomplete.
  const cut=14-((reveal<=.58)?reveal/.58*63:63+(reveal-.58)/.42*63);
  c.save();c.beginPath();c.rect(-49,cut,98,19-cut);c.clip();phaseTwoResidenceArt(c);c.restore();
  if(reveal<.999&&reveal>.12){
   const frameTop=Math.min(-18,cut-17);
   for(const xx of [-33,-12,10,32])line(c,[[xx,Math.min(11,cut+10)],[xx,frameTop]],'#a27b50',2.7);
   line(c,[[-33,frameTop],[32,frameTop]],'#b89467',2.6);
   line(c,[[-33,frameTop],[-12,Math.min(10,cut+10)]],'#896746',1.7);
   phaseTwoScaffold(c,Math.min(96,Math.max(23,-cut+16)));
  }
  if(reveal<.999){for(let i=0;i<3;i++){rect(c,29+i*4,11-i,8,2,'#a17a50');line(c,[[29+i*4,11-i],[37+i*4,11-i]],'#d1a878',.8);}}
 }
 if(f.stage!=='complete'&&!waiting&&scene?.homeBuild?.started&&!reduced.matches){
  const n=Math.min(10,[...scene.actors.values()].filter(v=>v.group==='homeBuild'&&v.action==='homeBuildWork').length*3);
  for(let i=0;i<n;i++){let a=(t*1.6+i*.17)%1;ellipse(c,-32+seed(i+401)*64+Math.sin(i+a*5)*a*7,-5-a*23,1.4,1.1,'#d1b78a99');}
 }
 c.restore();
 if(f.stage!=='complete'){
  const by=y-119,percent=Math.round(progress*100);
  const label=waiting?'Waiting for bricks':dismantle?(scene?.homeBuild?.started?'Demolishing':'Gathering builders…'):'Building home';
  c.save();rect(c,x-45,by,90,7,'#182a29');rect(c,x-44,by+1,88*progress,5,waiting?'#d8ab65':'#e6c384');
  c.font='bold 9px system-ui';c.textAlign='center';c.lineWidth=2.3;c.strokeStyle='#192725';c.fillStyle='#f3dfb2';c.strokeText(label+' · '+percent+'%',x,by-4);c.fillText(label+' · '+percent+'%',x,by-4);c.restore();
 }
}
function phaseTwoBrickBubble(c,x,y){
 c.save();ellipse(c,x,y-5,10,8,'#f4e0bd');rect(c,x-6,y-9,7,4,'#a9583d');rect(c,x+2,y-9,5,4,'#a9583d');rect(c,x-5,y-4,10,4,'#b86646');c.restore();
}
function templeAddChampionButton(dead){
 const panel=app.querySelector('.hero .panel');if(!panel||screen!=='gameover'||!dead.finalRankConfirmed||dead.finalRank!==1||dead.owner!==accountId||panel.querySelector('#templeDesignChampion'))return;
 const champ=currentSharedGraveyard()?.[0];if(champ?.id===dead.publicId&&champ.templeDecisionReady===true)return;
 const button=document.createElement('button');button.className='primary';button.id='templeDesignChampion';button.textContent="You're #1 – Design Your Temple!";button.addEventListener('click',()=>templeOpenDesigner(dead));panel.insertBefore(button,panel.querySelector('[data-act="new"]'));
}
// Pack full-scale parts into free cells around the drawing board.
function templePalettePages(ids){
 const pages=[];
 for(const id of ids){
  const d=templePart(id);let placed=false;
  for(let page=0;page<=pages.length&&!placed;page++){
   if(!pages[page])pages.push({used:Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>=2&&x<14&&y>=3&&y<13)),items:[]});
   const slot=pages[page];
   for(let y=0;y<=16-d.h&&!placed;y++)for(let x=0;x<=16-d.w&&!placed;x++){
    let free=true;
    for(let j=y;j<y+d.h&&free;j++)for(let i=x;i<x+d.w;i++)if(slot.used[j][i]){free=false;break;}
    if(!free)continue;
    for(let j=y;j<y+d.h;j++)for(let i=x;i<x+d.w;i++)slot.used[j][i]=true;
    slot.items.push({id,x,y});placed=true;
   }
   if(!placed&&page===pages.length-1&&slot.items.length===0)throw new Error('Temple part does not fit the desk');
  }
 }
 return pages.map(p=>p.items);
}
function templeOpenDesigner(dead){
 if(!dead?.finalRankConfirmed||dead.finalRank!==1||dead.owner!==accountId||accountMode!=='account'||!['gameover','camp','home'].includes(screen)||state?.run)return;
 if(document.querySelector('.temple-editor[open]'))return;
 const entry=readGraveyard().find(e=>graveyardPublicId(accountId,e.id)===dead.publicId);if(!entry)return;
 const champ=currentSharedGraveyard()?.[0];if(champ?.id!==dead.publicId||champ.templeDecisionReady!==false){notify('Champion ranking unavailable.');return;}
 const base=templeEditorBase(champ.templeActive),inventory=templeInventory(entry,base),parts=base.map(p=>({...p}));
 const draftKey='temple-design-draft-v2:'+entry.id+':'+(champ.templeActive?.id||'standard');
 try{const raw=gameStorage.getItem(draftKey);if(raw!==null){const draft=JSON.parse(raw);if(Array.isArray(draft)&&draft.length>0&&templeValidDesign(draft,entry,base))parts.splice(0,parts.length,...draft);}}catch{}
 let page=0;const paletteIds=[...inventory.keys()].sort((a,b)=>Number(!base.some(p=>p.id===a))-Number(!base.some(p=>p.id===b))||templePart(b).w*templePart(b).h-templePart(a).w*templePart(a).h||a-b),palettePages=templePalettePages(paletteIds);
 let selected=null,rotation=0,moving=-1,drag=null,saving=false,depth=1;
 const dialog=document.createElement('dialog');dialog.className='game-dialog temple-editor';dialog.setAttribute('aria-label','Design your temple');
 dialog.innerHTML='<div class="temple-desk"><header class="temple-desk-heading"><h2>Temple of '+esc(entry.name)+'</h2><button type="button" class="temple-palette-page" data-temple="page" aria-label="Next building parts"></button><button type="button" data-temple="close" aria-label="Close and save draft">×</button></header><div class="temple-editor-layout"><canvas class="temple-grid" width="600" height="500" aria-label="Temple design grid"></canvas><div class="temple-parts"></div></div><div class="temple-desk-controls"><small class="temple-status" role="status"></small><div class="temple-layer-tools" role="group" aria-label="Building layer" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px"><button type="button" data-temple="layer0" aria-pressed="false" title="Back layer">Back</button><button type="button" data-temple="layer1" aria-pressed="true" title="Middle layer">Middle</button><button type="button" data-temple="layer2" aria-pressed="false" title="Front layer">Front</button></div><div class="temple-tools"><button data-temple="rotate">Rotate</button><button data-temple="remove">Remove</button><button data-temple="deselect">Move</button><button data-temple="clear">Reset</button></div><div class="temple-finish"><button class="primary" data-temple="publish">Publish Temple</button></div><small class="temple-hint">At least 8 connected pieces, touching the ground.</small><small class="temple-conduct">Keep your design respectful. Offensive, hateful or sexually explicit designs are prohibited and may result in account suspension or a permanent ban.</small></div></div>';
 document.body.appendChild(dialog);const canvas=dialog.querySelector('canvas'),c=canvas.getContext('2d'),palette=dialog.querySelector('.temple-parts'),status=dialog.querySelector('.temple-status'),cell=50;
 const count=id=>parts.filter((p,i)=>p.id===id&&i!==moving).length;
 function redraw(){
  c.clearRect(0,0,600,500);c.fillStyle='#25332e';c.fillRect(0,0,600,500);
  c.strokeStyle='#718277';c.lineWidth=1;c.globalAlpha=.38;for(let x=0;x<=12;x++){c.beginPath();c.moveTo(x*cell,0);c.lineTo(x*cell,500);c.stroke()}for(let y=0;y<=10;y++){c.beginPath();c.moveTo(0,y*cell);c.lineTo(600,y*cell);c.stroke()}c.globalAlpha=1;
  c.strokeStyle='#d5bc83';c.lineWidth=4;c.beginPath();c.moveTo(0,498);c.lineTo(600,498);c.stroke();
  templePaintDesign(c,parts,cell,depth);
   for(const button of dialog.querySelectorAll('.temple-layer-tools button')){const active=Number(button.dataset.temple.slice(-1))===depth;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.style.background=active?'#514833':'';button.disabled=saving;}
  if(moving>=0&&parts[moving]){const p=parts[moving],z=templePartSize(p);c.strokeStyle='#f4e3a5';c.lineWidth=4;c.strokeRect(p.x*cell+2,p.y*cell+2,z.w*cell-4,z.h*cell-4);}
  try{gameStorage.setItem(draftKey,JSON.stringify(parts));}catch{}
  status.textContent=parts.length+' / '+templeMaxParts+' placed'+(!templeCompleteDesign(parts)?' · Connect 8+ pieces to ground':'')+(selected!==null?' · '+templePart(selected).name+' selected':'');
  for(const el of palette.querySelectorAll('button')){const id=Number(el.dataset.part);const left=inventory.get(id)-count(id);el.querySelector('small').textContent=left;el.setAttribute('aria-label',templePart(id).name+' · '+left+' available');el.classList.toggle('selected',selected===id);el.disabled=count(id)>=inventory.get(id)&&selected!==id;}
  dialog.querySelector('[data-temple="publish"]').disabled=saving||!templeCompleteDesign(parts)||!templeValidDesign(parts,entry,base);
 }
 function drawPalette(){palette.replaceChildren();const pageButton=dialog.querySelector('[data-temple="page"]');pageButton.hidden=palettePages.length<=1;pageButton.textContent='Parts '+(page+1)+'/'+palettePages.length+' ›';for(const {id,x,y} of palettePages[page]){const n=inventory.get(id),d=templePart(id),b=document.createElement('button');b.type='button';b.dataset.part=id;b.title=d.name;b.setAttribute('aria-label',d.name+' · '+n+' available');b.draggable=true;b.style.gridArea=(y+1)+' / '+(x+1)+' / span '+d.h+' / span '+d.w;b.innerHTML='<canvas width="'+(d.w*cell)+'" height="'+(d.h*cell)+'" aria-hidden="true"></canvas><span>'+esc(d.name)+'</span><small>'+n+'</small>';const pc=b.querySelector('canvas').getContext('2d');templePaintPart(pc,{id,x:0,y:0,r:0},cell);b.addEventListener('click',()=>{selected=selected===id&&moving<0?null:id;moving=-1;rotation=0;redraw()});let touchDrag=null;b.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;touchDrag={x:e.clientX,y:e.clientY};b.setPointerCapture(e.pointerId);});b.addEventListener('pointerup',e=>{if(!touchDrag)return;const dist=Math.hypot(e.clientX-touchDrag.x,e.clientY-touchDrag.y),bounds=canvas.getBoundingClientRect();touchDrag=null;if(dist>8&&e.clientX>=bounds.left&&e.clientX<=bounds.right&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom){selected=id;moving=-1;rotation=0;place(point(e));e.preventDefault();}});b.addEventListener('pointercancel',()=>{touchDrag=null});b.addEventListener('dragstart',e=>{selected=id;moving=-1;rotation=0;e.dataTransfer.setData('text/plain',String(id));redraw()});palette.appendChild(b);}}
 drawPalette();
 function point(e){const b=canvas.getBoundingClientRect();return {x:Math.floor((e.clientX-b.left)/b.width*12),y:Math.floor((e.clientY-b.top)/b.height*10)};}
 function place(q){if(selected===null)return false;const p={id:selected,x:q.x,y:q.y,r:rotation,z:depth},next=parts.slice();if(moving>=0)next[moving]=p;else next.push(p);if(!templeValidDesign(next,entry,base))return false;parts.splice(0,parts.length,...next);moving=-1;if(count(selected)>=inventory.get(selected))selected=null;redraw();return true;}
 function hit(q){const order=parts.map((p,i)=>({p,i})).filter(({p})=>templeDepth(p)===depth).sort((a,b)=>templePaintOrder(b.p,a.p)||b.i-a.i);return order.find(({p})=>{const z=templePartSize(p);return q.x>=p.x&&q.x<p.x+z.w&&q.y>=p.y&&q.y<p.y+z.h;})?.i??-1;}
 canvas.addEventListener('dragover',e=>e.preventDefault());canvas.addEventListener('drop',e=>{e.preventDefault();place(point(e))});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;const q=point(e);drag={q,x:e.clientX,y:e.clientY,hit:hit(q)};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const q=point(e),m=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8;if(m&&drag.hit>=0&&selected===null){moving=drag.hit;const p=parts[moving];selected=p.id;rotation=p.r;place(q)}else if(selected!==null){place(q)}else if(drag.hit>=0){moving=drag.hit;selected=parts[moving].id;rotation=parts[moving].r;redraw()}drag=null});
 canvas.addEventListener('pointercancel',()=>{drag=null});
 dialog.addEventListener('click',async e=>{
  const a=e.target.closest('[data-temple]')?.dataset.temple;if(!a||saving)return;
  if(a==='close'){dialog.close();return;}
   if(/^layer[0-2]$/.test(a)){const nextDepth=Number(a.slice(-1));if(nextDepth!==depth){if(moving>=0){const next=parts.slice();next[moving]={...next[moving],z:nextDepth};if(!templeValidDesign(next,entry,base)){status.textContent='That piece already exists in this layer.';return;}parts[moving]=next[moving];}depth=nextDepth;drag=null;}redraw();return;}
  if(a==='rotate'&&selected!==null){const r=(rotation+1)%4;if(moving>=0){const next=parts.slice();next[moving]={...next[moving],r};if(templeValidDesign(next,entry,base)){parts[moving]=next[moving];rotation=r;}}else rotation=r;}
  if(a==='remove'){if(moving>=0)parts.splice(moving,1);moving=-1;selected=null;}
  if(a==='deselect'){moving=-1;selected=null;}
  if(a==='page'){page=(page+1)%palettePages.length;drawPalette();redraw();return;}
  if(a==='clear'){parts.splice(0,parts.length,...base.map(p=>({...p})));moving=-1;selected=null;depth=1;}
  if(a==='publish'){
   if(!templeCompleteDesign(parts)||!templeValidDesign(parts,entry,base))return;
   saving=true;redraw();status.textContent='Checking champion and publishing…';
   try{await syncGraveyardWrites(accountId);const {error}=await authClient.rpc('publish_temple_design',{p_life_id:entry.id,p_parts:parts,p_tab:tabOwner}).abortSignal(requestTimeout(9000));if(error)throw error;try{gameStorage.removeItem(draftKey)}catch{}saving=false;dialog.close();const b=$('templeDesignChampion');if(b){b.disabled=true;b.textContent='Temple published';}notify('Your temple has been published.');void fetchSharedGraveyard().catch(()=>{});return;}
   catch(err){saving=false;redraw();status.textContent='Could not publish. You must still be the confirmed #1 champion, and the design must be valid.';return;}
  }
  redraw();
 });
 dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();redraw();
}

/* Three persistent temple residents. Cosmetic rituals use the normal town pathfinder and clock. */
function houseHasResident(h,id){return !!id&&(h.residentId===id||h.partnerId===id||h.discipleId===id);}
function ensureTempleResidents(p,h){
 const used=new Set(p.houses.filter(o=>o!==h).flatMap(o=>[o.residentId,o.partnerId,o.discipleId]).filter(Boolean));
 for(const key of ['residentId','partnerId','discipleId']){
  let id=h[key];if(!id||used.has(id)||!p.villagers.some(v=>v.id===id)){
   let v=p.villagers.find(v=>!used.has(v.id)&&!['residentId','partnerId','discipleId'].some(k=>k!==key&&h[k]===v.id));
   if(!v)v=addVillager(p);id=h[key]=v.id;
  }used.add(id);
 }
}
function templeDiscipleTitle(p){return 'Disciple of '+(p.templeAppearance?.name||'the Divine');}
function templeResidents(p,h){
 return [h?.residentId,h?.partnerId,h?.discipleId].map(id=>p.villagers.find(v=>v.id===id)).filter(Boolean);
}
function templeResidentMarkup(p){
 const h=specialHouse(p,'temple'),names=templeResidents(p,h).map(v=>v.name).join(' · ');
 return '<div class="row temple-house-heading"><canvas id="villagerPortrait" width="192" height="128" class="villager-portrait temple-portrait" aria-label="'+esc(names+' — '+templeDiscipleTitle(p))+'"></canvas><div><h3>'+esc(templeName(p))+'</h3><small>'+esc(names)+'</small><small>'+esc(templeDiscipleTitle(p))+'</small></div></div>';
}
function paintTemplePortrait(c,p,h,t,reduceMotion=false){
 c.setTransform(2,0,0,2,0,0);
 rect(c,0,0,96,64,grad(c,0,0,96,64,'#39555b','#15252c'));
 const residents=templeResidents(p,h);
 residents.forEach((v,i)=>{
  const x=48+(i-(residents.length-1)/2)*30;
  const idle=reduceMotion?0:Math.sin(t*1.6+i*2.1)*.12;
  sprite(c,x,59,.8,{...v,job:'temple',templeStyle:i},idle);
 });
}
// Three stable sanctuary vestments, inspired by dark ceremonial robes.
// The same articulated sprite is used in the village and in the temple portrait.
function discipleStyle(p){
 if(Number.isInteger(p.templeStyle))return ((p.templeStyle%3)+3)%3;
 const h=state?.houses?.find(h=>h.job==='temple'&&houseHasResident(h,p.id));
 const i=h?[h.residentId,h.partnerId,h.discipleId].indexOf(p.id):-1;
 return i<0?0:i;
}
function discipleRobe(c,walk,style=0){
 const sway=Math.sin(walk)*1.8,gold='#d8b16b',darkGold='#98733f',light='#f1d395';
 const cloth=['#353d51','#282e40','#394152'][style]||'#30384b';
 poly(c,[[-11,-35],[0,-30],[11,-35],[11,-17],[15+sway,-2],[6+sway,-.7],[0,-2],[-7+sway,-.7],[-15+sway,-2],[-11,-17]],grad(c,-13,-30,14,-3,cloth,'#151923'),'#10141e');
 poly(c,[[-9,-16],[-6,-16],[-8+sway,-3],[-13+sway,-3]],'#44495a');
 poly(c,[[4,-16],[7,-16],[12+sway,-3],[7+sway,-3]],'#111620');
 // Ivory stole panels, arranged differently on each of the three disciples.
 const panels=style===0?[-6,6]:style===1?[-7,7]:[6];
 for(const x of panels){
  const w=style===1?3.7:style===2?4.6:2.6,k=x<0?-1:1,ex=x+k*1.7+sway;
  poly(c,[[x-w/2,-17],[x+w/2,-17],[ex+w/2,-4],[ex,-2.8],[ex-w/2,-4]],grad(c,x-w/2,-17,ex+w/2,-3,'#e5dcc3','#a99b80'),darkGold);
  line(c,[[x-w/2,-17],[ex-w/2,-4],[ex,-2.8],[ex+w/2,-4]],gold,.75);
  line(c,[[ex,-8],[ex,-5]],darkGold,.7);line(c,[[ex-1.2,-6.5],[ex+1.2,-6.5]],darkGold,.7);
 }
 // Gold hem and embroidered front seam.
 line(c,[[-14+sway,-3.3],[-7+sway,-2],[0,-3.4],[7+sway,-2],[14+sway,-3.3]],gold,1.15);
 line(c,[[0,-15],[sway*.35,-4]],gold,.9);
 for(let y=-13;y<-4;y+=3){
  const k=((y+13)/3)%2?1:-1;line(c,[[0,y-1],[k*1.7,y],[0,y+1]],darkGold,.8);
 }
 // Ceremonial shoulder mantle and gold chain.
 poly(c,[[-13,-34],[-7,-37],[0,-32],[7,-37],[13,-34],[12,-28],[7,-26],[0,-29],[-7,-26],[-12,-28]],grad(c,-12,-36,12,-26,'#454e61','#252a39'),'#151923');
 line(c,[[-12,-29],[-7,-27],[0,-30],[7,-27],[12,-29]],gold,1.1);
 for(const side of [-1,1]){
  line(c,[[side*11,-33],[side*7,-31],[side*9,-29]],darkGold,1);
  ellipse(c,side*7,-30,1.35,1.35,light);
 }
 c.beginPath();c.moveTo(-7,-29);c.quadraticCurveTo(0,-18,7,-29);c.strokeStyle=gold;c.lineWidth=.85;c.stroke();
 ellipse(c,0,-23,style===1?3.5:2.7,3.3,darkGold);ellipse(c,0,-23,style===1?2.8:2.1,2.7,'#252938');
 if(style===0){line(c,[[-1.5,-23],[1.5,-23]],light,.8);line(c,[[0,-25],[0,-21]],light,.8);}
 else if(style===1){poly(c,[[0,-25.5],[2,-23],[0,-20.5],[-2,-23]],gold);ellipse(c,0,-23,.85,.85,'#383241');}
 else {c.beginPath();c.arc(0,-23,1.45,0,Math.PI*2);c.strokeStyle=light;c.lineWidth=.85;c.stroke();}
 poly(c,[[-10,-17],[10,-17],[10,-14],[-10,-14]],'#514333',darkGold);
 line(c,[[-9,-16.7],[9,-16.7]],gold,.75);ellipse(c,0,-15.4,2.6,2.4,gold);ellipse(c,0,-15.4,1.4,1.3,'#544635');
}
function discipleHood(c,skin,style=0){
 const gold='#d8b16b',cloth=['#353d51','#282e40','#394152'][style]||'#30384b';
 // Wide pointed hood with a near-black opening; only the lower face shows.
 poly(c,[[-13,-35],[-13,-46],[-9,-54],[-1,-60],[7,-55],[12,-48],[13,-35],[7,-31],[0,-29],[-7,-31]],grad(c,-12,-57,12,-31,cloth,'#171b27'),'#11151f');
 poly(c,[[-9,-39],[-8,-47],[0,-54],[8,-47],[10,-39],[5,-34],[0,-32],[-5,-34]],'#080b12');
 c.save();c.beginPath();c.moveTo(-9,-39);c.lineTo(-8,-47);c.lineTo(0,-54);c.lineTo(8,-47);c.lineTo(10,-39);c.lineTo(5,-34);c.lineTo(0,-32);c.lineTo(-5,-34);c.closePath();c.clip();
 ellipse(c,1,-37,4.7,4.7,grad(c,0,-42,0,-32,'#1c1c23',skin));
 line(c,[[0,-35.5],[3,-35.4]],'#59433f',.55);c.restore();
 line(c,[[-9,-39],[-8,-47],[0,-54],[8,-47],[10,-39],[5,-34],[0,-32],[-5,-34],[-9,-39]],gold,1.05);
 line(c,[[-11,-43],[-10,-48],[-5,-54]],'#987743',.8);
 line(c,[[10,-43],[10,-48],[5,-54]],'#987743',.8);
 if(style===0){line(c,[[-2,-56],[0,-58],[2,-56]],gold,.8);}
 else if(style===1){poly(c,[[0,-59],[1.4,-57],[0,-55],[-1.4,-57]],gold);}
 else {line(c,[[-3,-55],[0,-57],[3,-55]],gold,.9);ellipse(c,0,-57,.65,.65,'#efcf8e');}
}
// id, weight, duration, target; rare rituals have one or two weight points.
const discipleRituals=[
 ['prayer',12,5,'temple'],['meditate',11,7,'quiet'],['bow',10,3,'temple'],['read',9,6,'quiet'],
 ['candle',8,5,'temple'],['incense',8,6,'temple'],['bell',7,4,'temple'],['bless',7,4,'person'],
 ['scripture',6,6,'quiet'],['offering',6,5,'temple'],['beads',6,5,'quiet'],['chant',5,6,'temple'],
 ['flowers',5,5,'temple'],['wash',4,5,'temple'],['procession',4,5,'center'],['starGaze',3,6,'quiet'],
 ['ward',2,5,'temple'],['levitate',1,5,'quiet'],['vision',1,5,'quiet'],['miracle',1,5,'center']
];
function discipleChoose(roll=Math.random()){
 let n=roll*discipleRituals.reduce((sum,d)=>sum+d[1],0);
 for(const d of discipleRituals){n-=d[1];if(n<0)return d;}return discipleRituals[0];
}
function townStartDiscipleRitual(scene,v,t){
 const h=specialHouse(scene.owner,'temple');if(!h||!houseHasResident(h,v.id)||v.retiring||v.carry||v.group||v.reaction)return false;
 if([...scene.actors.values()].some(w=>w!==v&&w.discipleRitual))return false;
 const d=discipleChoose(),[id,,duration,kind]=d,[x,y]=housingPlots[h.plot],nav=scene.nav;let targets=[];
 if(kind==='temple')targets=[{x:x-22,y:y+25},{x:x+22,y:y+25},{x,y:y+24},{x:x-47,y:y+10},{x:x+47,y:y+10}].sort(()=>Math.random()-.5).map(q=>townPoint(nav,q)).filter(q=>q&&Math.hypot(q.x-x,q.y-y)<65);
 else if(kind==='person'){const others=[...scene.actors.values()].filter(w=>w!==v&&townCanSocial(w));if(others.length){const w=pick(others);targets=[townPoint(nav,{x:w.x+(w.x<v.x?14:-14),y:w.y})];}}
 else targets=[townSpot(nav,kind==='center'?'center':'any')];
 for(const q of targets){if(!q)continue;if(townGo(v,nav,q,'discipleRitual',duration)){v.discipleRitual={id,duration,face:kind==='temple'?(q.x>x?-1:1):null};v.nextDisciple=t+townRand(12,30);return true;}}
 v.nextDisciple=t+5;return false;
}
function disciplePose(v,t){
 const id=v.discipleRitual?.id,q=Math.sin(t*5+v.phase),pose={s:.57,strike:.1,dy:0};
 if(id==='prayer'||id==='meditate'||id==='beads'){pose.s=.49;pose.dy=2;}
 if(id==='bow'){pose.dy=4*Math.abs(q);pose.strike=.15;}
 if(['bell','bless','incense','chant','ward','miracle','procession'].includes(id))pose.strike=.5+q*.22;
 if(id==='levitate'){pose.dy=-6-Math.sin(t*2)*3;pose.strike=.35;}
 if(id==='wash'||id==='scripture')pose.strike=.35+q*.2;
 return pose;
}
function discipleDrawRitual(c,v,t){
 const a=v.discipleRitual;if(!a)return;const id=a.id,q=Math.sin(t*5+v.phase),gold='#e4c078',light='#fff0bb',brown='#805d40';
 const spark=(x,y,n=4,col=gold)=>{for(let k=0;k<n;k++){let p=(t*.65+k/n)%1;ellipse(c,x+Math.sin(k*2.4+t)*p*10,y-p*17,1.2*(1-p)+.35,1.1*(1-p)+.3,col);}};
 const book=(x,y)=>{poly(c,[[x-8,y-3],[x,y],[x+8,y-3],[x+7,y+6],[x,y+8],[x-7,y+6]],'#e3d7ab',brown);line(c,[[x,y],[x,y+8]],brown,1);for(let k=0;k<2;k++)line(c,[[x-5,y+k*2+1],[x-2,y+k*2+2]],'#a48c6d',.6);};
 c.save();
 switch(id){
 case 'prayer':line(c,[[3,-13],[7,-20],[10,-17]],'#d5ab7d',2.5);spark(6,-23,3);break;
 case 'meditate':ellipse(c,0,1,13,3,'#bba46d44');line(c,[[-8,-7],[0,-10],[8,-7]],gold,1.5);break;
 case 'bow':ellipse(c,8,1,5,1.5,'#c7af7955');break;
 case 'read':book(10,-16);break;
 case 'candle':rect(c,10,-16,3,9,'#e4d6ac');ellipse(c,11.5,-18,1.7,3+q,light);glow(c,11,-18,10,'#edc16d55');break;
 case 'incense':line(c,[[6,-17],[12,-8],[16,-17]],gold,1);ellipse(c,12,-7,4,2,brown);spark(12,-10,5,'#c6c7b9');break;
 case 'bell':poly(c,[[8,-17+q*2],[12,-22+q*2],[16,-17+q*2],[18,-12+q*2],[6,-12+q*2]],gold,brown);ellipse(c,12,-10+q*2,1.4,1.5,light);break;
 case 'bless':spark(15,-21,6,light);line(c,[[10,-21],[17,-26]],gold,1.5);break;
 case 'scripture':rect(c,4,-15,14,9,'#e4d6b1');line(c,[[7,-13],[15,-13]],brown,.7);line(c,[[11,-16],[17,-24+q*2]],gold,1.2);break;
 case 'offering':ellipse(c,10,-6,8,3,brown);for(let k=0;k<4;k++)ellipse(c,5+k*3,-9,2,2,k%2?'#c16f54':'#d7b16b');break;
 case 'beads':for(let k=0;k<7;k++)ellipse(c,9+Math.cos(k*.9)*3,-13+Math.sin(k*.9)*5,1.2,1.2,gold);break;
 case 'chant':spark(2,-32,5,'#e4d7a4');c.font='8px sans-serif';c.fillStyle=gold;c.fillText('♪',9,-29-q*4);break;
 case 'flowers':line(c,[[8,-7],[11,-19]],'#779261',1.5);for(let k=0;k<5;k++)ellipse(c,11+Math.cos(k*1.26)*3,-19+Math.sin(k*1.26)*3,1.6,1.6,'#e7c2ce');break;
 case 'wash':ellipse(c,10,-4,8,3,'#789c9d');for(let k=0;k<4;k++)ellipse(c,6+k*3,-7-Math.abs(q)*3,1,1.2,'#b5dce1');break;
 case 'procession':line(c,[[12,0],[12,-34]],brown,2);poly(c,[[12,-33],[23,-31+q],[23,-21],[12,-24]],'#997655',gold);ellipse(c,18,-28,2,2,gold);break;
 case 'starGaze':spark(12,-34,3,light);break;
 case 'ward':c.strokeStyle=gold;c.lineWidth=1.2;c.beginPath();c.ellipse(0,0,15,5,0,0,Math.PI*2);c.stroke();spark(0,-6,8);break;
 case 'levitate':ellipse(c,0,8+q,12,3,'#d5bb7844');spark(0,-2,7);break;
 case 'vision':glow(c,0,-25,19,'#e2cb7855');ellipse(c,0,-35,4,3,light);spark(0,-35,9);break;
 case 'miracle':glow(c,0,-12,28,'#ffd99166');for(let k=0;k<8;k++){let angle=k*Math.PI/4+t*.6;line(c,[[Math.cos(angle)*8,-13+Math.sin(angle)*8],[Math.cos(angle)*18,-13+Math.sin(angle)*18]],gold,1.4);}spark(0,-20,12,light);break;
 }c.restore();
}
