'use strict';
window.JoyTraining=(()=>{
 let session=null;
 const labels={daily:'Тренировка на сегодня',dictation:'Напиши услышанное',recall:'Вспомни по-русски',mistakes:'Разберём трудные слова'};
 function cards(){const count=vocab.filter(w=>state.mistakes[w.id]).length;return `<section class="section"><h2>Вспоминать самому</h2><p class="muted">Попробуй ответить без готовых вариантов. Ошибки подскажут, что повторить.</p><div class="grid">${[['daily','🌱','10 заданий: сначала ошибки и слова, которым пора вернуться.'],['dictation','✍️','Послушай слово и напиши его по-японски.'],['recall','💬','Увидь русский смысл и вспомни японское слово.'],['mistakes','🔎',`${count} слов для закрепления. Два верных ответа в разных раундах убирают слово из этого списка.`]].map(([key,icon,desc])=>`<button class="card link" data-action="trainingStart" data-value="${key}"><span class="card-emoji">${icon}</span><h3>${labels[key]}</h3><p class="small muted">${desc}</p></button>`).join('')}</div></section>`;}
 function start(mode){const current=data.lessons.find(l=>l.id===state.lastLesson)||data.lessons[0];const familiar=new Set([...Object.keys(state.review),...Object.keys(state.mistakes),...current.vocab.map(w=>w.id)]);const pool=mode==='daily'?vocab.filter(w=>familiar.has(w.id)):mode==='mistakes'?vocab:current.vocab;
  JoyPracticeInput.reset();session={mode,items:C.practicePool(state,pool,mode),index:0,correct:0,result:null,revealed:false};setPage('training');
 }
 function view(){if(!session)return cards();const s=session;
  if(!s.items.length)return `<div class="card empty"><h1>Пока нет трудных слов</h1><p>Ошибки в диктанте, вспоминании и тесте «Услышь слово» автоматически попадут сюда.</p>${btn('К практике','nav','practice')}</div>`;
  if(s.index>=s.items.length)return `<div class="card center"><div class="achievement">🌸</div><h1>Хорошая практика!</h1><p>${s.correct} из ${s.items.length} — самостоятельно с первой попытки.</p><p class="muted">Трудные слова сохранены. Можно вернуться к ним в следующем раунде.</p><div class="gap">${btn('Повторить трудные','trainingStart','mistakes','secondary')}${btn('К практике','nav','practice')}</div></div>`;
  const w=s.items[s.index],recall=s.mode==='recall'||(s.mode==='daily'&&s.index%2===1);
  const ambiguous=!recall&&vocab.some(other=>other.ja!==w.ja&&C.normalizeAnswer(other.kana)===C.normalizeAnswer(w.kana));
  return `<div class="quiz"><div class="row">${btn('К практике','nav','practice','ghost')}<span>${s.index+1} / ${s.items.length}</span></div><h1>${labels[s.mode]}</h1>${progress(s.index,s.items.length)}<p class="small muted">${s.mode==='dictation'||s.mode==='recall'?'Слова из последней открытой главы. Выбери другую главу, чтобы сменить набор.':'Тренируем нужные сейчас слова.'}</p><div class="question">${recall?esc(w.ru):'Что ты слышишь?'}</div>${ambiguous?`<p class="meaning-context note">По смыслу: ${esc(w.ru)}</p>`:''}${!recall||s.result!==null?`<div class="center">${btn('▶ Слушать слово','audio',w.audio)}</div>`:''}<form id="trainingForm" class="section">${JoyPracticeInput.view(s.result!==null)}${s.result===null?`<div class="gap training-submit"><button class="btn" type="submit">Проверить</button>${btn('Не помню — показать','trainingReveal','','ghost')}</div>`:''}</form>${s.result!==null?`<div class="feedback"><strong>${s.result?'Верно, самостоятельно!':s.revealed?'Разберём и повторим.':'Пока не совпало с карточкой.'}</strong><p class="jp" lang="ja">${esc(w.ja)}</p><p>${esc(w.kana)} — ${esc(w.ru)}</p><p class="small">${s.result?'Произнеси слово ещё раз вслух.':'Это проверка конкретного слова из курса, а не всех возможных синонимов. Слово добавлено в трудные.'}</p></div>${btn('Дальше','trainingNext','','full')}`:''}</div>`;
 }
 function answer(reveal=false){
  if(!session||session.result!==null||JoyPracticeInput.isComposing())return;
  const w=session.items[session.index];
  const typed=reveal?'':JoyPracticeInput.readAnswer(C.matchesAnswer($('#trainingAnswer').value,w));
  if(!reveal&&typed===null)return;
  session.revealed=reveal;session.result=!reveal&&C.matchesAnswer(typed,w);
  if(session.result)session.correct++;
  C.recordAnswer(state,w.id,session.result);C.grade(state,w.id,session.result?2:0);save();render();
 }
 document.addEventListener('keydown',e=>{if(e.target.id==='trainingAnswer'&&e.key==='Enter'&&(e.isComposing||e.keyCode===229||JoyPracticeInput.isComposing()))e.preventDefault();});
 document.addEventListener('submit',e=>{if(e.target.id==='trainingForm'){e.preventDefault();answer();}});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='trainingStart')start(b.dataset.value);if(b.dataset.action==='trainingReveal'){e.preventDefault();answer(true);}if(b.dataset.action==='trainingNext'&&session&&session.result!==null){stopAudio();JoyPracticeInput.reset();session.index++;session.result=null;session.revealed=false;render();}});
 return{cards,view,start};
})();
