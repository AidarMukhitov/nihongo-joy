(function(root){
 'use strict';
 const defaults=()=>({version:1,steps:{},review:{},mistakes:{},favorites:[],knownKana:[],knownKanji:[],history:{},lastLesson:1,options:{speed:1,showKana:true,romaji:true,goal:10,inputMethod:'typing'}});
 const day=(now=new Date())=>`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
 function touch(s){const k=day();s.history[k]=(s.history[k]||0)+1;}
 function complete(s,id,step){const key=String(id);if(!s.steps[key])s.steps[key]=[];if(!s.steps[key].includes(step)){s.steps[key].push(step);touch(s);return true;}return false;}
 function grade(s,id,quality,now=Date.now()){
  const old=s.review[id]||{interval:0,reps:0};
  const interval=quality===0?0:quality===1?Math.min(180,Math.max(1,Math.round((old.interval||1)*1.3))):old.interval?Math.min(180,old.interval*2.5):1;
  s.review[id]={interval,reps:quality===0?0:old.reps+1,due:now+(quality===0?600000:interval*86400000)};touch(s);return s.review[id];
 }
 function shuffle(items,rng=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function normalizeAnswer(value){return String(value).replace(/[\uFF61-\uFF9F]+/g,s=>s.normalize('NFKC')).normalize('NFC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s、]/g,'').replace(/[。！？!?.,]+$/g,'');}
 function matchesAnswer(value,word){const text=normalizeAnswer(value);return !!text&&[word.ja,word.kana].some(x=>normalizeAnswer(x)===text);}
 function recordAnswer(s,id,correct){
  if(!/^w_[a-f0-9]{20}$/.test(id))return;
  const old=s.mistakes[id];
  if(!correct)s.mistakes[id]={fails:Math.min(999,(old?.fails||0)+1),streak:0};
  else if(old){if(old.streak>=1)delete s.mistakes[id];else old.streak=1;}
 }
 function practicePool(s,words,mode,limit=10,now=Date.now(),rng=Math.random){
  const errors=words.filter(w=>s.mistakes[w.id]);
  if(mode==='mistakes')return shuffle(errors,rng).slice(0,limit);
  if(mode!=='daily')return shuffle(words,rng).slice(0,limit);
  const due=words.filter(w=>s.review[w.id]&&s.review[w.id].due<=now&&!s.mistakes[w.id]);
  const rest=words.filter(w=>!s.mistakes[w.id]&&!due.some(d=>d.id===w.id));
  return [...shuffle(errors,rng),...shuffle(due,rng),...shuffle(rest,rng)].slice(0,limit);
 }
 function importState(raw){
  if(!raw||raw.version!==1||typeof raw.steps!=='object'||!raw.steps||Array.isArray(raw.steps))throw Error('Это не резервная копия Nihongo Joy версии 1');
  const s=defaults();
  for(const [k,v]of Object.entries(raw.steps))if(/^\d{1,3}$/.test(k)&&Array.isArray(v))s.steps[k]=[...new Set(v.filter(x=>Number.isInteger(x)&&x>=0&&x<4))];
  for(const f of ['favorites','knownKana','knownKanji'])if(Array.isArray(raw[f]))s[f]=[...new Set(raw[f].filter(x=>typeof x==='string'&&x.length<100))].slice(0,10000);
  if(raw.review&&typeof raw.review==='object')for(const [k,v]of Object.entries(raw.review).slice(0,10000))if(/^[a-zA-Z0-9_-]{1,80}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&v&&Number.isFinite(v.due)&&v.due>=0&&Number.isFinite(v.interval)&&v.interval>=0&&v.interval<=180&&Number.isInteger(v.reps)&&v.reps>=0)s.review[k]={due:v.due,interval:v.interval,reps:v.reps};
  if(raw.mistakes&&typeof raw.mistakes==='object')for(const [k,v]of Object.entries(raw.mistakes).slice(0,10000))if(/^w_[a-f0-9]{20}$/.test(k)&&v&&Number.isInteger(v.fails)&&v.fails>0&&v.fails<=999&&[0,1].includes(v.streak))s.mistakes[k]={fails:v.fails,streak:v.streak};
  if(raw.history&&typeof raw.history==='object')for(const [k,v]of Object.entries(raw.history))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number.isInteger(v)&&v>=0&&v<100000)s.history[k]=v;
  if(Number.isInteger(raw.lastLesson)&&raw.lastLesson>0&&raw.lastLesson<1000)s.lastLesson=raw.lastLesson;
  const o=raw.options||{};if([.65,.8,1,1.15].includes(o.speed))s.options.speed=o.speed;
  if(typeof o.showKana==='boolean')s.options.showKana=o.showKana;if(typeof o.romaji==='boolean')s.options.romaji=o.romaji;
  if(['typing','kana'].includes(o.inputMethod))s.options.inputMethod=o.inputMethod;
  if([5,10,20].includes(o.goal))s.options.goal=o.goal;return s;
 }
 const api={defaults,day,touch,complete,grade,shuffle,normalizeAnswer,matchesAnswer,recordAnswer,practicePool,importState};root.JoyCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis==='undefined'?window:globalThis);
