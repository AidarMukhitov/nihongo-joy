'use strict';
window.JoyPracticeInput=(()=>{
 let draft='',composing=false,literal=false,row='a',script='hiragana';
 const rows={
  a:['あいうえお','a i u e o'],k:['かきくけこ','ka ki ku ke ko'],
  s:['さしすせそ','sa shi su se so'],t:['たちつてと','ta chi tsu te to'],
  n:['なにぬねの','na ni nu ne no'],h:['はひふへほ','ha hi fu he ho'],
  m:['まみむめも','ma mi mu me mo'],y:['やゆよ','ya yu yo'],
  r:['らりるれろ','ra ri ru re ro'],w:['わをんー','wa wo n долгота'],
  g:['がぎぐげご','ga gi gu ge go'],z:['ざじずぜぞ','za ji zu ze zo'],
  d:['だぢづでど','da di du de do'],b:['ばびぶべぼ','ba bi bu be bo'],
  p:['ぱぴぷぺぽ','pa pi pu pe po'],small:['ぁぃぅぇぉゃゅょっゎゔ','xa xi xu xe xo xya xyu xyo xtsu xwa vu']
 };
 const mode=()=>state.options.inputMethod==='kana'?'kana':'typing';
 const toScript=s=>script==='katakana'?s.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)):s;
 function button(label,action,value,selected=false,cls=''){
  return `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}"${selected?' aria-pressed="true"':' aria-pressed="false"'}>${label}</button>`;
 }
 function statusFor(parsed){
  if(parsed.invalid)return 'Здесь есть неподдержанные символы. Переключи клавиатуру телефона на английский или используй кнопки каны. Набранное можно исправить или очистить.';
  if(parsed.pending.toLowerCase()==='n')return 'В конце слова n станет ん при проверке. Перед гласной для ん напиши n\' (например: kin\'youbi).';
  if(parsed.pending)return `Допиши слог «${parsed.pending}» или выбери знак на клавиатуре каны. Это ещё не ошибка в слове.`;
  return '';
 }
 function keyboard(){
  return `<div class="input-methods" role="group" aria-label="Вид каны">${button('あ Хирагана','kanaScript','hiragana',script==='hiragana','input-choice')}${button('ア Катакана','kanaScript','katakana',script==='katakana','input-choice')}</div><p class="small muted">1. Выбери ряд · 2. Нажми нужный знак</p><div class="kana-row-picker" role="group" aria-label="Ряд каны">${Object.entries(rows).map(([id,[chars,roman]])=>button(id==='small'?'ゃ Малые':`${toScript(chars[0])} <small>${roman.split(' ')[0]}</small>`,'kanaRow',id,row===id,'kana-row')).join('')}</div><div class="input-kana-keys" role="group" aria-label="Знаки выбранного ряда">${[...rows[row][0]].map((ch,i)=>['ん','ー'].includes(ch)?'':button(`<span lang="ja">${toScript(ch)}</span><small>${rows[row][1].split(' ')[i]}</small>`,'kanaInsert',toScript(ch),false,'input-kana-key')).join('')}</div><div class="kana-edit-controls">${button(`${toScript('ん')} · n`,'kanaInsert',toScript('ん'),false,'btn secondary')}${button('ー · долгота','kanaInsert','ー',false,'btn secondary')}${button('⌫ Удалить','kanaEdit','backspace',false,'btn ghost')}${button('Очистить','kanaEdit','clear',false,'btn ghost')}</div><p class="small muted">Ряды が, ざ, だ, ば, ぱ — звонкие и полузвонкие знаки. Кнопка «Малые» — для ゃ, ゅ, ょ, っ и маленьких гласных.</p>`;
 }
 function view(disabled=false){
  const parsed=literal&&disabled?{text:draft,pending:'',invalid:''}:JoyJapaneseInput.convert(draft,{final:disabled});
  return `<label for="trainingAnswer">Твой ответ</label>${!disabled?`<div class="input-methods" role="group" aria-label="Способ ввода">${button('Aa Латиница','trainingInputMode','typing',mode()==='typing','input-choice')}${button('あ Кнопки каны','trainingInputMode','kana',mode()==='kana','input-choice')}</div>`:''}<input id="trainingAnswer" class="search practice-answer" value="${esc(draft)}" lang="${mode()==='kana'?'ja':'en'}" inputmode="${mode()==='kana'?'none':'text'}" ${mode()==='kana'?'readonly':''} autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="120" aria-describedby="trainingInputHelp trainingInputStatus" placeholder="${mode()==='kana'?'Нажимай знаки ниже':'Например: sushi'}" ${disabled?'disabled':''}><div class="answer-preview"><span class="small muted">Получится по-японски</span><output id="trainingPreview" class="jp" lang="ja" aria-live="polite">${esc(parsed.text)||'—'}</output></div><p id="trainingInputStatus" class="small input-status" role="status">${disabled?'':esc(statusFor(parsed))}</p>${!disabled?`<p id="trainingInputHelp" class="small muted">${mode()==='typing'?'Пиши английскими буквами: sushi → すし. Японские символы тоже принимаются.':'Японская клавиатура телефона не нужна. Для исправления выбери место в поле ответа и нажми знак или «Удалить».'}</p><div id="kanaKeyboard" class="practice-keyboard" ${mode()==='kana'?'':'hidden'}>${mode()==='kana'?keyboard():''}</div><details class="input-guide"><summary>Как набрать маленькие знаки и долготу?</summary><p><b>shi → し, chi → ち, tsu → つ; kya → きゃ.</b><br>Двойной согласный: kitte → きって. Отдельная маленькая っ: xtsu.<br>Долгие гласные набирай полностью: ou → おう, oo → おお, uu → うう. Для черты ー используй дефис: ko-hi- → こーひー.<br>ん перед гласной: n' (kin'youbi → きんようび). を: wo. は в приветствии こんにちは: konnichiha.<br>Маленькие гласные: xa, xi, xu, xe, xo. Для ティ: thi или te + xi; ディ: dhi или de + xi. Ввод ti даёт ち, di — ぢ.</p><p>Проверяется написание слова из курса. Долгота и маленькие знаки важны. Хирагана, катакана и кандзи из карточки принимаются.</p></details>`:'<p id="trainingInputHelp" class="small muted">Твой введённый ответ сохранён выше.</p>'}`;
 }
 function refresh(){
  const input=$('#trainingAnswer');if(!input||input.disabled)return;
  draft=input.value;literal=false;if(composing)return;
  const parsed=JoyJapaneseInput.convert(draft);
  $('#trainingPreview').textContent=parsed.text||'—';
  $('#trainingInputStatus').textContent=statusFor(parsed);
 }
 function readAnswer(acceptAsWritten=false){
  const input=$('#trainingAnswer');if(!input||input.disabled||composing)return null;
  draft=input.value;
  if(!draft.trim()){notify('Введи ответ или выбери «Не помню»');return null;}
  // The caller can preserve an exact card spelling, including Japanese with an acronym.
  if(acceptAsWritten){literal=true;return draft;}
  const parsed=JoyJapaneseInput.convert(draft,{final:true});
  if(parsed.pending||parsed.invalid){$('#trainingInputStatus').textContent=statusFor(parsed);return null;}
  return parsed.text;
 }
 function changeMode(value){
  if(!['kana','typing'].includes(value))return;
  const input=$('#trainingAnswer');if(!input||input.disabled)return;
  draft=input.value;
  if(value==='kana')draft=JoyJapaneseInput.convert(draft,{final:true}).text;
  state.options.inputMethod=value;save();composing=false;
  // Only rebuild the input area; changing input method must not submit or reveal the answer.
  const form=$('#trainingForm');
  const controls=form.querySelector('.training-submit');
  form.innerHTML=view()+controls.outerHTML;
 }
 function edit(value,action){
  const input=$('#trainingAnswer');if(!input||input.disabled||mode()!=='kana')return;
  const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;
  let from=start,to=end,insert=value;
  if(action==='clear'){from=0;to=input.value.length;insert='';}
  if(action==='backspace'){
   insert='';if(from===to&&from>0)from-=[...input.value.slice(0,from)].at(-1).length;
  }
  const next=input.value.slice(0,from)+insert+input.value.slice(to);
  if(next.length>input.maxLength){notify('Ответ слишком длинный');return;}
  input.value=next;input.focus({preventScroll:true});input.setSelectionRange(from+insert.length,from+insert.length);refresh();
 }
 document.addEventListener('input',e=>{if(e.target.id==='trainingAnswer')refresh();});
 document.addEventListener('compositionstart',e=>{if(e.target.id==='trainingAnswer')composing=true;});
 document.addEventListener('compositionend',e=>{if(e.target.id==='trainingAnswer'){composing=false;refresh();}});
 document.addEventListener('pointerdown',e=>{if(e.target.closest('[data-action="kanaInsert"],[data-action="kanaEdit"]'))e.preventDefault();});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action,value=b.dataset.value,input=$('#trainingAnswer');
  if(!input||input.disabled)return;
  if(action==='trainingInputMode')changeMode(value);
  if(action==='kanaRow'&&Object.hasOwn(rows,value)){row=value;$('#kanaKeyboard').innerHTML=keyboard();}
  if(action==='kanaScript'&&['hiragana','katakana'].includes(value)){script=value;$('#kanaKeyboard').innerHTML=keyboard();}
  if(action==='kanaInsert'&&[...Object.values(rows).map(r=>r[0]).join('')].some(ch=>toScript(ch)===value))edit(value,'insert');
  if(action==='kanaEdit'&&['backspace','clear'].includes(value))edit('',value);
 });
 return{view,readAnswer,isComposing:()=>composing,reset:()=>{draft='';composing=false;literal=false;}};
})();
