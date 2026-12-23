const STORAGE_KEY = 'melody-companion-v1';
const DB_NAME = 'melody-voice-db';
const DB_STORE = 'notes';

const SUPABASE_URL = 'https://bfsftmvglkqyktayaqil.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_smgcfnX8gnq3jdJxzfNhOA_bXbTSNPI';
const CLOUD_TABLE = 'melody_state';
const CLOUD_VOICE_TABLE = 'melody_voice_notes';
const CLOUD_VOICE_BUCKET = 'melody-voice-notes';
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
});
let currentUser = null;
let cloudSaveTimer = null;
let cloudSyncBusy = false;
let cloudSavePending = false;

const defaults = {
  character: {
    name:'Melody', level:3, className:'Bard', subclass:'College of Glamour', species:'Tiefling', background:'Wayfarer',
    hpMax:24, hpCurrent:24, tempHp:0, ac:12, spellDc:13, spellAttack:'+5',
    abilities:{STR:{score:9,mod:-1},DEX:{score:14,mod:2},CON:{score:13,mod:1},INT:{score:12,mod:1},WIS:{score:12,mod:1},CHA:{score:16,mod:3}}
  },
  resources:{bardicUsed:0,slot1Used:0,slot2Used:0},
  sessions:[],
  people:[
    {id:crypto.randomUUID(),name:'Bahh',role:'Tiny black kobold',relationship:'הילד שלי',status:'נעדר',opinion:'אני מוצאת אותו. נקודה.',notes:'אומר בעיקר BAHH!! ואוהב דברים נוצצים.'},
    {id:crypto.randomUUID(),name:'Stryper',role:'Archer',relationship:'מסובך',status:'בחיים',opinion:'מעצבן, יעיל, ואיכשהו תמיד נראה טוב מדי.',notes:'הציל את Rendor מה־Fireball.'},
    {id:crypto.randomUUID(),name:'Ella',role:'Warrior',relationship:'כבוד',status:'פצועה',opinion:'קוביות בבטן, דאגר, ואפס אינסטינקט הישרדותי. אייקון.',notes:'נלחמה בענקים ליד Trabelga.'},
    {id:crypto.randomUUID(),name:'Jayden',role:'Authority / wizard-ish',relationship:'זהיר',status:'פעיל',opinion:'יודע יותר ממה שהוא אומר.',notes:'הזהיר שמלחמה מתקרבת.'}
  ],
  threads:[
    {id:crypto.randomUUID(),title:'למצוא את Bahh',status:'open',priority:'high',notes:'עדיין נעדר.'},
    {id:crypto.randomUUID(),title:'מלחמה מתקרבת',status:'open',priority:'high',notes:'Trabelga יושבת באמצע.'},
    {id:crypto.randomUUID(),title:'עץ החיים נגוע',status:'open',priority:'high',notes:'הקשר ללגון ולמועצת החיים.'},
    {id:crypto.randomUUID(),title:'העננים הסגולים בעיר של Caelan',status:'open',priority:'high',notes:'החזון באמברוזיה.'},
    {id:crypto.randomUUID(),title:'התיבה הבלתי נראית והיהלום איפשהו',status:'open',priority:'low',notes:'כן, יש גם את זה.'}
  ]
};

const spellData = [
  {name:'Fire Bolt',level:'cantrip',type:'Tiefling',range:'120 ft',tags:['Action'],desc:'פגיעת אש מרחוק. מגיע מ־Infernal Legacy.'},
  {name:'Thaumaturgy',level:'cantrip',type:'Tiefling',range:'30 ft',tags:['Action','Utility'],desc:'אפקטים דרמטיים קטנים. קול, אורות וסימנים על־טבעיים.'},
  {name:'True Strike',level:'cantrip',type:'Bard',range:'Self • weapon range',tags:['Action','Attack'],desc:'קסם התקפי שמשתלב עם נשק. טווח הפגיעה בפועל נקבע לפי הנשק שבו משתמשים.'},
  {name:'Mage Hand',level:'cantrip',type:'Bard',range:'30 ft',tags:['Action'],desc:'יד קסומה להזזה ומניפולציה של חפצים.'},
  {name:'Dissonant Whispers',level:'1',type:'Bard',range:'60 ft',tags:['Action','Enchantment'],desc:'לחישה צורמת שעושה Psychic damage ויכולה לגרום למטרה לברוח.'},
  {name:"Tasha's Hideous Laughter",level:'1',type:'Bard',range:'30 ft',tags:['Action','Concentration','Enchantment'],desc:'המטרה נופלת וצוחקת, Prone ו־Incapacitated כל עוד הקסם מחזיק.'},
  {name:'Thunderwave',level:'1',type:'Bard',range:'Self • 15-ft Cube',tags:['Action'],desc:'גל רעם בקובייה של 15 ft שיוצאת ממך, עושה נזק ודוחפת אויבים 10 ft.'},
  {name:'Healing Word',level:'1',type:'Bard',range:'60 ft',tags:['Bonus Action'],desc:'ריפוי מרחוק כ־Bonus Action. קסם החילוץ הקלאסי.'},
  {name:'Detect Thoughts',level:'2',type:'Bard',range:'Self • thoughts within 30 ft',tags:['Action','Concentration'],desc:'קוראת מחשבות שטחיות של יצורים בטווח 30 ft, ויכולה לנסות לחדור לעומק לרגש, פחד או משהו גדול שיושב בראש.'},
  {name:'Phantasmal Force',level:'2',type:'Bard',range:'60 ft',tags:['Action','Concentration','Illusion'],desc:'יוצרת אשליה בתוך הראש של יצור אחד. הוא חווה אותה כאמיתית, ואשליה מסוכנת יכולה גם לעשות Psychic damage.'},
  {name:'Charm Person',level:'1',type:'auto',range:'30 ft',tags:['Glamour','Enchantment'],desc:'מוכן תמיד בזכות College of Glamour. לא נספר בתוך ששת הקסמים הרגילים.'},
  {name:'Mirror Image',level:'2',type:'auto',range:'Self',tags:['Glamour','Illusion'],desc:'מוכן תמיד בזכות College of Glamour. יוצר כפילים אשלייתיים שמקשים לפגוע בך.'},
  {name:'Hellish Rebuke',level:'1',type:'auto',range:'60 ft',tags:['Reaction','Tiefling'],desc:'תגובה אחרי שמישהו פוגע בך. Infernal Legacy נותן פעם אחת בחינם בכל Long Rest.'}
];

let state = loadState();
let activeSpellFilter='all';
let mediaRecorder=null, mediaStream=null, recordChunks=[], recordStartedAt=0, timerHandle=null;
let editing = {type:null,id:null};

const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>[...root.querySelectorAll(s)];

function loadState(){
  try { const s=JSON.parse(localStorage.getItem(STORAGE_KEY)); return s ? deepMerge(structuredClone(defaults),s) : structuredClone(defaults); }
  catch { return structuredClone(defaults); }
}
function deepMerge(a,b){
  if(Array.isArray(a)||Array.isArray(b)) return b ?? a;
  if(a&&typeof a==='object'&&b&&typeof b==='object'){
    const out={...a}; Object.keys(b).forEach(k=>out[k]=k in a?deepMerge(a[k],b[k]):b[k]); return out;
  }
  return b ?? a;
}
function saveState(show=true,syncCloud=true){
  localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
  if(show) flashSaved();
  renderDashboard();
  if(syncCloud && currentUser) scheduleCloudSave();
}
function flashSaved(){
  const t=$('#saveText'); const d=$('#saveDot');
  t.textContent=currentUser?'נשמר מקומית • מסנכרן...':'נשמר';
  d.style.background='#d6af67';
  setTimeout(()=>{t.textContent=currentUser?'מסונכרן לענן':'נשמר מקומית';d.style.background='var(--green)'},900);
}
function toast(msg){ const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),1800); }

const titles={dashboard:'הדאשבורד של מלודי',character:'דף הדמות',spells:'הקסמים שלי',sessions:'יומן סשנים',people:'אנשים שפגשנו',threads:'חוטי עלילה',voice:'Voice Notes',backup:'גיבוי וסנכרון'};
function switchView(name){
  $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
  $$('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
  $('#pageTitle').textContent=titles[name]||'';
  $('.sidebar').classList.remove('open');
  if(name==='voice') renderVoiceNotes();
}
$$('.nav-btn').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
$$('[data-jump]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.jump)));
$('#mobileNavBtn').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));

function renderDashboard(){
  const c=state.character; $('#dashLevel').textContent=c.level; $('#hpCurrentDisplay').textContent=c.hpCurrent; $('#hpMaxDisplay').textContent=c.hpMax;
  $('#tempHpQuick').value=c.tempHp; $('#acQuick').value=c.ac; $('#dashSpellDc').textContent=c.spellDc; $('#dashSpellAtk').textContent=c.spellAttack;
  renderPips('#bardicPips',3,state.resources.bardicUsed,'bardicUsed');
  renderPips('#slot1Pips',4,state.resources.slot1Used,'slot1Used');
  renderPips('#slot2Pips',2,state.resources.slot2Used,'slot2Used');
  const open=state.threads.filter(t=>t.status==='open').slice(0,4); $('#dashThreads').innerHTML=open.length?open.map(t=>`<div class="stack-item"><div><b>${esc(t.title)}</b><small>${esc(t.notes||'')}</small></div><span class="status-open">●</span></div>`).join(''):'<div class="empty-state">אין חוטים פתוחים.</div>';
  const last=[...state.sessions].sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
  $('#dashLastSession').className=last?'':'empty-state';
  $('#dashLastSession').innerHTML=last?`<div class="journal-card"><div class="journal-head"><div><h3>${esc(last.title)}</h3><div class="meta-row"><span>${esc(last.date||'')}</span></div></div></div><p>${nl2br(esc(last.summary||''))}</p></div>`:'עוד אין סשן שמור.';
}
function renderPips(sel,total,used,key){ const el=$(sel); el.innerHTML=''; for(let i=0;i<total;i++){const b=document.createElement('button'); b.className='pip'+(i<used?' used':''); b.title=i<used?'משומש':'זמין'; b.addEventListener('click',()=>{state.resources[key]=i<used?i:i+1;saveState();});el.appendChild(b);} }
$$('[data-hp]').forEach(b=>b.addEventListener('click',()=>{state.character.hpCurrent=Math.max(0,Math.min(state.character.hpMax,state.character.hpCurrent+Number(b.dataset.hp)));saveState();renderCharacter();}));
$('#tempHpQuick').addEventListener('change',e=>{state.character.tempHp=Math.max(0,Number(e.target.value)||0);saveState();renderCharacter();});
$('#acQuick').addEventListener('change',e=>{state.character.ac=Math.max(0,Number(e.target.value)||0);saveState();renderCharacter();});
$('#resetBardic').addEventListener('click',()=>{state.resources.bardicUsed=0;saveState();toast('Bardic Inspiration אופס');});
$('#resetSlots').addEventListener('click',()=>{state.resources.slot1Used=0;state.resources.slot2Used=0;saveState();toast('Spell slots חזרו');});

function renderCharacter(){
  $$('[data-char]').forEach(input=>{const k=input.dataset.char;input.value=state.character[k]??'';});
  $('#abilityGrid').innerHTML=Object.entries(state.character.abilities).map(([k,v])=>`<div class="ability"><b>${k}</b><strong>${v.score}</strong><small>${v.mod>=0?'+':''}${v.mod}</small></div>`).join('');
}
$$('[data-char]').forEach(input=>input.addEventListener('change',e=>{const k=e.target.dataset.char;const numeric=['level','hpMax','hpCurrent','tempHp','ac','spellDc'].includes(k);state.character[k]=numeric?Number(e.target.value):e.target.value;saveState();renderDashboard();}));

function renderSpells(){
  const q=$('#spellSearch').value.trim().toLowerCase();
  const list=spellData.filter(s=>{
    const matchQ=!q||(s.name+' '+s.desc+' '+s.tags.join(' ')).toLowerCase().includes(q);
    const matchF=activeSpellFilter==='all'||String(s.level)===activeSpellFilter||(activeSpellFilter==='auto'&&s.type==='auto');
    return matchQ&&matchF;
  });
  $('#spellGrid').innerHTML=list.map(s=>`<article class="spell-card"><div class="spell-top"><h3>${esc(s.name)}</h3><span class="badge">${s.level==='cantrip'?'Cantrip':'L'+s.level}</span></div><div class="spell-range"><span>⌖ RANGE</span><strong>${esc(s.range)}</strong></div><div class="spell-meta">${s.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div><p>${esc(s.desc)}</p></article>`).join('');
}
$$('#spellFilters button').forEach(b=>b.addEventListener('click',()=>{$$('#spellFilters button').forEach(x=>x.classList.remove('active'));b.classList.add('active');activeSpellFilter=b.dataset.spellFilter;renderSpells();}));
$('#spellSearch').addEventListener('input',renderSpells);

function renderSessions(){
  const q=$('#sessionSearch').value.trim().toLowerCase();
  const arr=[...state.sessions].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).filter(s=>(s.title+' '+s.summary+' '+s.keyMoments+' '+s.loot+' '+s.quotes).toLowerCase().includes(q));
  $('#sessionsList').innerHTML=arr.length?arr.map(s=>`<article class="journal-card"><div class="journal-head"><div><h3>${esc(s.title)}</h3><div class="meta-row"><span>${esc(s.date||'')}</span></div></div><div class="card-actions"><button class="tiny-btn" data-edit-session="${s.id}">עריכה</button><button class="tiny-btn danger-text" data-delete-session="${s.id}">מחיקה</button></div></div><p>${nl2br(esc(s.summary||''))}</p>${s.keyMoments?`<p><b>רגעים:</b> ${nl2br(esc(s.keyMoments))}</p>`:''}${s.loot?`<p><b>Loot:</b> ${nl2br(esc(s.loot))}</p>`:''}${s.quotes?`<p><b>ציטוטים:</b> ${nl2br(esc(s.quotes))}</p>`:''}</article>`).join(''):'<div class="empty-state">עוד אין סשנים. זה הזמן להתחיל.</div>';
  $$('[data-edit-session]').forEach(b=>b.onclick=()=>openSessionEditor(b.dataset.editSession));
  $$('[data-delete-session]').forEach(b=>b.onclick=()=>{if(confirm('למחוק את הסשן?')){state.sessions=state.sessions.filter(x=>x.id!==b.dataset.deleteSession);saveState();renderSessions();}});
}
$('#sessionSearch').addEventListener('input',renderSessions); $('#addSessionBtn').addEventListener('click',()=>openSessionEditor());
function openSessionEditor(id){
  const s=id?state.sessions.find(x=>x.id===id):{title:'',date:new Date().toISOString().slice(0,10),summary:'',keyMoments:'',loot:'',quotes:''}; editing={type:'session',id:id||null};
  openEditor('סשן',[
    ['title','כותרת',s.title,'text'],['date','תאריך',s.date,'date'],['summary','סיכום',s.summary,'textarea','full'],['keyMoments','רגעים אייקוניים',s.keyMoments,'textarea','full'],['loot','Loot / דברים שמצאנו',s.loot,'textarea','full'],['quotes','ציטוטים',s.quotes,'textarea','full']
  ]);
}

function renderPeople(){
  const q=$('#peopleSearch').value.trim().toLowerCase(); const arr=state.people.filter(p=>(p.name+' '+p.role+' '+p.relationship+' '+p.opinion+' '+p.notes).toLowerCase().includes(q));
  $('#peopleGrid').innerHTML=arr.length?arr.map(p=>`<article class="person-card"><div class="person-head"><div><h3>${esc(p.name)}</h3><div class="meta-row"><span>${esc(p.role||'')}</span><span>${esc(p.status||'')}</span></div></div><div class="card-actions"><button class="tiny-btn" data-edit-person="${p.id}">עריכה</button></div></div><span class="relationship">${esc(p.relationship||'לא ברור')}</span><p><b>מה מלודי חושבת:</b><br>${nl2br(esc(p.opinion||''))}</p>${p.notes?`<p>${nl2br(esc(p.notes))}</p>`:''}</article>`).join(''):'<div class="empty-state">עוד אין דמויות.</div>';
  $$('[data-edit-person]').forEach(b=>b.onclick=()=>openPersonEditor(b.dataset.editPerson));
}
$('#peopleSearch').addEventListener('input',renderPeople); $('#addPersonBtn').addEventListener('click',()=>openPersonEditor());
function openPersonEditor(id){const p=id?state.people.find(x=>x.id===id):{name:'',role:'',relationship:'',status:'',opinion:'',notes:''};editing={type:'person',id:id||null};openEditor('דמות',[
 ['name','שם',p.name,'text'],['role','תפקיד / מי זה',p.role,'text'],['relationship','היחס של מלודי',p.relationship,'text'],['status','סטטוס',p.status,'text'],['opinion','מה מלודי חושבת עליו/ה',p.opinion,'textarea','full'],['notes','הערות',p.notes,'textarea','full']
],true);}

function renderThreads(){const f=$('#threadFilter').value;const arr=state.threads.filter(t=>f==='all'||t.status===f);$('#threadsList').innerHTML=arr.length?arr.map(t=>`<article class="thread-card ${t.status==='resolved'?'resolved':''}"><div class="thread-head"><div><h3>${esc(t.title)}</h3><div class="meta-row"><span>${t.status==='open'?'פתוח':'נפתר'}</span><span>Priority: ${esc(t.priority||'normal')}</span></div></div><div class="card-actions"><button class="tiny-btn" data-toggle-thread="${t.id}">${t.status==='open'?'סמן כנפתר':'פתח מחדש'}</button><button class="tiny-btn" data-edit-thread="${t.id}">עריכה</button></div></div><p>${nl2br(esc(t.notes||''))}</p></article>`).join(''):'<div class="empty-state">אין חוטים להצגה.</div>';$$('[data-toggle-thread]').forEach(b=>b.onclick=()=>{const t=state.threads.find(x=>x.id===b.dataset.toggleThread);t.status=t.status==='open'?'resolved':'open';saveState();renderThreads();});$$('[data-edit-thread]').forEach(b=>b.onclick=()=>openThreadEditor(b.dataset.editThread));}
$('#threadFilter').addEventListener('change',renderThreads);$('#addThreadBtn').addEventListener('click',()=>openThreadEditor());
function openThreadEditor(id){const t=id?state.threads.find(x=>x.id===id):{title:'',status:'open',priority:'normal',notes:''};editing={type:'thread',id:id||null};openEditor('חוט עלילה',[
 ['title','כותרת',t.title,'text'],['status','סטטוס',t.status,'select:open|resolved'],['priority','עדיפות',t.priority,'select:low|normal|high'],['notes','מה אנחנו יודעות',t.notes,'textarea','full']
],true);}

function openEditor(title,fields,allowDelete=false){$('#dialogTitle').textContent=title;const wrap=$('#dialogFields');wrap.className='dialog-field-grid';wrap.innerHTML=fields.map(([name,label,value,type,cls])=>{const c=cls==='full'?'full':'';if(type==='textarea')return `<label class="${c}">${esc(label)}<textarea data-field="${name}" rows="5">${esc(value||'')}</textarea></label>`;if(type.startsWith('select:')){const opts=type.split(':')[1].split('|');return `<label class="${c}">${esc(label)}<select class="select" data-field="${name}">${opts.map(o=>`<option value="${o}" ${o===value?'selected':''}>${o}</option>`).join('')}</select></label>`;}return `<label class="${c}">${esc(label)}<input data-field="${name}" type="${type}" value="${escAttr(value||'')}"></label>`;}).join('')+(allowDelete&&editing.id?`<button type="button" class="tiny-btn danger-text full" id="dialogDelete">מחיקה</button>`:'');
  if($('#dialogDelete')) $('#dialogDelete').onclick=deleteEditing;
  $('#editorDialog').showModal();
}
$('#editorForm').addEventListener('submit',e=>{e.preventDefault();const vals={};$$('[data-field]',$('#dialogFields')).forEach(el=>vals[el.dataset.field]=el.value);if(editing.type==='session'){if(editing.id)Object.assign(state.sessions.find(x=>x.id===editing.id),vals);else state.sessions.push({id:crypto.randomUUID(),...vals});renderSessions();}if(editing.type==='person'){if(editing.id)Object.assign(state.people.find(x=>x.id===editing.id),vals);else state.people.push({id:crypto.randomUUID(),...vals});renderPeople();}if(editing.type==='thread'){if(editing.id)Object.assign(state.threads.find(x=>x.id===editing.id),vals);else state.threads.push({id:crypto.randomUUID(),...vals});renderThreads();}saveState();$('#editorDialog').close();});
function deleteEditing(){if(!confirm('למחוק?'))return;if(editing.type==='person')state.people=state.people.filter(x=>x.id!==editing.id);if(editing.type==='thread')state.threads=state.threads.filter(x=>x.id!==editing.id);saveState();renderPeople();renderThreads();$('#editorDialog').close();}

$('#quickNoteBtn').addEventListener('click',()=>{$('#quickNoteText').value='';$('#quickDialog').showModal();});
$('#quickForm').addEventListener('submit',e=>{e.preventDefault();const txt=$('#quickNoteText').value.trim();if(!txt)return;let s=[...state.sessions].sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];if(!s){s={id:crypto.randomUUID(),title:'סשן חדש',date:new Date().toISOString().slice(0,10),summary:'',keyMoments:'',loot:'',quotes:''};state.sessions.push(s);}s.keyMoments=(s.keyMoments?s.keyMoments+'\n':'')+'• '+txt;saveState();renderSessions();$('#quickDialog').close();toast('נשמר בסשן האחרון');});

async function openVoiceDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function voicePut(note){const db=await openVoiceDb();return new Promise((res,rej)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).put(note);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
async function voiceAll(){const db=await openVoiceDb();return new Promise((res,rej)=>{const req=db.transaction(DB_STORE).objectStore(DB_STORE).getAll();req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error);});}
async function voiceDelete(id){const db=await openVoiceDb();return new Promise((res,rej)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).delete(id);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('הדפדפן לא תומך בהקלטה');return;}try{mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});recordChunks=[];mediaRecorder=new MediaRecorder(mediaStream);mediaRecorder.ondataavailable=e=>{if(e.data.size)recordChunks.push(e.data);};mediaRecorder.onstop=saveRecording;mediaRecorder.start();recordStartedAt=Date.now();$('#recordOrb').classList.add('recording');$('#recordStatus').textContent='מקליטה...';$('#startRecord').disabled=true;$('#stopRecord').disabled=false;updateTimer();timerHandle=setInterval(updateTimer,500);}catch(e){toast('לא התקבלה הרשאת מיקרופון');}}
function updateTimer(){const sec=Math.floor((Date.now()-recordStartedAt)/1000);$('#recordTimer').textContent=`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;}
function stopRecording(){if(mediaRecorder?.state==='recording')mediaRecorder.stop();clearInterval(timerHandle);mediaStream?.getTracks().forEach(t=>t.stop());$('#recordOrb').classList.remove('recording');$('#recordStatus').textContent='שומרת...';$('#startRecord').disabled=false;$('#stopRecord').disabled=true;}
async function saveRecording(){
  const blob=new Blob(recordChunks,{type:mediaRecorder.mimeType||'audio/webm'});
  const id=crypto.randomUUID();
  const note={id,createdAt:new Date().toISOString(),title:`Voice Note ${new Date().toLocaleString('he-IL')}`,blob};
  try{
    if(currentUser){
      await cloudVoiceUpload(note);
      toast('ההקלטה נשמרה בענן');
    }else{
      await voicePut(note);
      toast('ההקלטה נשמרה מקומית');
    }
  }catch(err){
    console.error(err);
    await voicePut(note);
    toast('הענן לא היה זמין, ההקלטה נשמרה מקומית');
  }
  $('#recordTimer').textContent='00:00';$('#recordStatus').textContent='נשמר';renderVoiceNotes();
}
$('#startRecord').addEventListener('click',startRecording);$('#stopRecord').addEventListener('click',stopRecording);

async function cloudVoiceUpload(note){
  if(!currentUser) throw new Error('not signed in');
  const mime=(note.blob.type||'audio/webm').split(';')[0];
  const ext=(mime.includes('mp4')?'m4a':mime.includes('mpeg')?'mp3':mime.includes('ogg')?'ogg':mime.includes('wav')?'wav':'webm');
  const path=`${currentUser.id}/${note.id}.${ext}`;
  const {error:uploadError}=await supabaseClient.storage.from(CLOUD_VOICE_BUCKET).upload(path,note.blob,{contentType:mime,upsert:false});
  if(uploadError) throw uploadError;
  const {error:metaError}=await supabaseClient.from(CLOUD_VOICE_TABLE).insert({
    id:note.id,user_id:currentUser.id,title:note.title,storage_path:path,mime_type:mime,size_bytes:note.blob.size,created_at:note.createdAt
  });
  if(metaError){
    await supabaseClient.storage.from(CLOUD_VOICE_BUCKET).remove([path]);
    throw metaError;
  }
}

async function cloudVoiceAll(){
  if(!currentUser) return [];
  const {data,error}=await supabaseClient.from(CLOUD_VOICE_TABLE).select('*').order('created_at',{ascending:false});
  if(error) throw error;
  const notes=[];
  for(const row of data||[]){
    const {data:signed,error:signedError}=await supabaseClient.storage.from(CLOUD_VOICE_BUCKET).createSignedUrl(row.storage_path,3600);
    if(!signedError) notes.push({...row,cloud:true,url:signed.signedUrl,createdAt:row.created_at});
  }
  return notes;
}

async function cloudVoiceDelete(note){
  if(!currentUser) return;
  const {error:storageError}=await supabaseClient.storage.from(CLOUD_VOICE_BUCKET).remove([note.storage_path]);
  if(storageError) throw storageError;
  const {error:metaError}=await supabaseClient.from(CLOUD_VOICE_TABLE).delete().eq('id',note.id);
  if(metaError) throw metaError;
}

async function renderVoiceNotes(){
  let notes=[];
  if(currentUser){
    try{notes=await cloudVoiceAll();}catch(err){console.error(err);toast('לא הצלחתי לטעון הקלטות מהענן');}
  }else{
    try{notes=await voiceAll();}catch{}
    notes.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }
  $('#voiceList').innerHTML=notes.length?'':`<div class="empty-state">עוד אין הקלטות.</div>`;
  for(const n of notes){
    const url=n.cloud?n.url:URL.createObjectURL(n.blob);
    const el=document.createElement('div');el.className='voice-item';
    el.innerHTML=`<div class="voice-head"><div><b>${esc(n.title)}</b><div class="meta-row"><span>${new Date(n.createdAt).toLocaleString('he-IL')}</span><span>${n.cloud?'☁ בענן':'מקומי'}</span></div></div><div class="card-actions"><a class="tiny-btn" href="${url}" download="melody-${n.createdAt.slice(0,10)}.webm">הורדה</a><button class="tiny-btn danger-text">מחיקה</button></div></div><audio controls src="${url}"></audio>`;
    el.querySelector('button').onclick=async()=>{
      try{if(n.cloud) await cloudVoiceDelete(n); else await voiceDelete(n.id); if(!n.cloud) URL.revokeObjectURL(url);renderVoiceNotes();}
      catch(err){console.error(err);toast('לא הצלחתי למחוק את ההקלטה');}
    };
    $('#voiceList').appendChild(el);
  }
}

async function migrateLocalVoiceNotes(){
  if(!currentUser){toast('צריך להתחבר קודם');return;}
  let notes=[];try{notes=await voiceAll();}catch{}
  if(!notes.length){toast('אין הקלטות מקומיות להעברה');return;}
  $('#cloudMigrateVoiceBtn').disabled=true;
  let moved=0;
  for(const note of notes){
    try{await cloudVoiceUpload(note);await voiceDelete(note.id);moved++;}catch(err){console.error(err);}
  }
  $('#cloudMigrateVoiceBtn').disabled=false;
  toast(`הועלו ${moved} הקלטות לענן`);renderVoiceNotes();
}

function setCloudUi(){
  const loggedIn=!!currentUser;
  $('#cloudLoggedOut').hidden=loggedIn;
  $('#cloudLoggedIn').hidden=!loggedIn;
  $('#cloudBadge').textContent=loggedIn?'מחובר':'מנותק';
  $('#cloudBadge').classList.toggle('cloud-online',loggedIn);
  if(loggedIn) $('#cloudUserEmail').textContent=currentUser.email||'משתמש';
  $('#saveText').textContent=loggedIn?'מסונכרן לענן':'נשמר מקומית';
}

function setCloudStatus(text){
  const el=$('#cloudStatusText'); if(el) el.textContent=text;
}
function setLastSync(date=new Date()){
  const el=$('#cloudLastSync'); if(el) el.textContent=date.toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'});
}
function scheduleCloudSave(){
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer=setTimeout(()=>cloudSaveState(false),700);
}
async function cloudSaveState(showToast=true){
  if(!currentUser) return;
  if(cloudSyncBusy){cloudSavePending=true;return;}
  cloudSyncBusy=true;setCloudStatus('שומר...');
  try{
    const now=new Date().toISOString();
    const {error}=await supabaseClient.from(CLOUD_TABLE).upsert({user_id:currentUser.id,data:state,updated_at:now},{onConflict:'user_id'});
    if(error) throw error;
    setCloudStatus('מסונכרן');setLastSync(new Date(now));
    if(showToast) toast('המידע סונכרן לענן');
  }catch(err){console.error(err);setCloudStatus('שגיאת סנכרון');if(showToast) toast('לא הצלחתי לסנכרן לענן');}
  finally{
    cloudSyncBusy=false;
    if(cloudSavePending){cloudSavePending=false;scheduleCloudSave();}
  }
}
async function cloudLoadOrSeed(){
  if(!currentUser) return;
  setCloudStatus('בודק ענן...');
  const {data,error}=await supabaseClient.from(CLOUD_TABLE).select('data,updated_at').eq('user_id',currentUser.id).maybeSingle();
  if(error){console.error(error);setCloudStatus('שגיאה');toast('לא הצלחתי לקרוא את Supabase');return;}
  if(!data){
    await cloudSaveState(false);setCloudStatus('הועלה לענן');toast('המידע המקומי שלך הועלה לענן');return;
  }
  const hasLocal=!!localStorage.getItem(STORAGE_KEY);
  let useCloud=true;
  if(hasLocal){
    useCloud=confirm('מצאתי מידע גם במכשיר הזה וגם בענן.\n\nאישור = לטעון את הגיבוי מהענן.\nביטול = להשאיר את המידע המקומי ולהעלות אותו לענן.');
  }
  if(useCloud){
    state=deepMerge(structuredClone(defaults),data.data||{});
    saveState(false,false);renderAll();setCloudStatus('נטען מהענן');setLastSync(new Date(data.updated_at));toast('הגיבוי מהענן נטען');
  }else{
    await cloudSaveState(false);setCloudStatus('המקומי הועלה');toast('המידע המקומי נשמר בענן');
  }
}
async function sendMagicLink(){
  const email=$('#cloudEmail').value.trim();
  if(!email){toast('תכניסי אימייל');return;}
  $('#cloudLoginBtn').disabled=true;$('#cloudLoginBtn').textContent='שולחת...';
  const {error}=await supabaseClient.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin}});
  $('#cloudLoginBtn').disabled=false;$('#cloudLoginBtn').textContent='שלחי לי קישור התחברות';
  if(error){console.error(error);toast('לא הצלחתי לשלוח קישור');return;}
  toast('נשלח קישור התחברות למייל ✨');
}
async function signOutCloud(){
  await supabaseClient.auth.signOut();currentUser=null;setCloudUi();renderVoiceNotes();toast('התנתקת מהענן');
}
async function initSupabase(){
  if(!supabaseClient){console.error('Supabase client unavailable');return;}
  $('#cloudLoginBtn')?.addEventListener('click',sendMagicLink);
  $('#cloudLogoutBtn')?.addEventListener('click',signOutCloud);
  $('#cloudSyncBtn')?.addEventListener('click',()=>cloudSaveState(true));
  $('#cloudMigrateVoiceBtn')?.addEventListener('click',migrateLocalVoiceNotes);
  const {data:{session}}=await supabaseClient.auth.getSession();
  currentUser=session?.user||null;setCloudUi();
  if(currentUser) await cloudLoadOrSeed();
  supabaseClient.auth.onAuthStateChange(async(event,session)=>{
    const previousId=currentUser?.id;currentUser=session?.user||null;setCloudUi();
    if(currentUser && currentUser.id!==previousId) await cloudLoadOrSeed();
    if(event==='SIGNED_OUT') renderVoiceNotes();
  });
}

$('#exportBtn').addEventListener('click',()=>downloadFile(`melody-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(state,null,2),'application/json'));
$('#exportTextBtn').addEventListener('click',()=>{const txt=[...state.sessions].sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(s=>`${s.date} | ${s.title}\n${s.summary}\nרגעים: ${s.keyMoments||''}\nLoot: ${s.loot||''}\nציטוטים: ${s.quotes||''}`).join('\n\n====================\n\n');downloadFile('melody-sessions.txt',txt,'text/plain;charset=utf-8');});
$('#importInput').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const obj=JSON.parse(await f.text());state=deepMerge(structuredClone(defaults),obj);saveState();renderAll();toast('הגיבוי נטען');}catch{toast('קובץ לא תקין');}e.target.value='';});
function downloadFile(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}

function esc(s=''){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}function escAttr(s=''){return esc(s);}function nl2br(s=''){return s.replace(/\n/g,'<br>');}
function renderAll(){renderDashboard();renderCharacter();renderSpells();renderSessions();renderPeople();renderThreads();}
renderAll();
initSupabase().catch(err=>console.error('Supabase init failed',err));

if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./service-worker.js').catch(()=>{}); }
