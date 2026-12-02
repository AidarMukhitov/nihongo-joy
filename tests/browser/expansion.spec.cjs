const {test,expect}=require('@playwright/test');
const course=require('../../web/course.json');

test('dictation supplies meaning when the same sound has different spellings',async({page})=>{
 await page.goto('/');
 await expect(page.locator('[data-action="trainingStart"][data-value="daily"]')).toBeVisible();
 await page.evaluate(()=>{state.lastLesson=50;C.practicePool=(_state,pool)=>[pool.find(w=>w.ja==='飴')];JoyTraining.start('dictation');});
 await expect(page.locator('.meaning-context')).toContainText('конфета');
 await page.locator('#trainingAnswer').fill('雨');await page.locator('#trainingForm button[type="submit"]').click();
 await expect(page.locator('.feedback')).toContainText('Пока не совпало');
 await page.evaluate(()=>JoyTraining.start('dictation'));
 await page.locator('#trainingAnswer').fill('あめ');await page.locator('#trainingForm button[type="submit"]').click();
 await expect(page.locator('.feedback')).toContainText('Верно');
 await page.evaluate(()=>JoyTraining.start('recall'));
 await expect(page.locator('.question')).toContainText('конфета');await expect(page.locator('.meaning-context')).toHaveCount(0);
});

test('listening choices never reject another translation of the same recording',async({page})=>{
 await page.goto('/');
 await expect(page.locator('[data-action="trainingStart"][data-value="daily"]')).toBeVisible();
 const results=await page.evaluate(()=>{
  const original=C.shuffle,results=[];
  try {for(const ja of ['予約','雨']){
   const target=vocab.find(w=>w.ja===ja);
   const forbidden=vocab.filter(w=>w!==target&&(w.audio===target.audio||C.normalizeAnswer(w.kana)===C.normalizeAnswer(target.kana))).map(w=>w.ru).filter(ru=>ru!==target.ru);
   C.shuffle=items=>[...items].sort((a,b)=>{const rank=x=>typeof x==='string'?(forbidden.includes(x)?0:1):(x===target?0:1);return rank(a)-rank(b);});
   startQuiz('listening');const question=quiz.items[0];
   results.push({ja,forbidden,options:question.options,correct:question.correct,target:target.ru});
  }} finally {C.shuffle=original;}
  return results;
 });
 for(const result of results){
  expect(result.forbidden.length).toBeGreaterThan(0);
  expect(result.correct).toBe(result.target);expect(result.options).toContain(result.correct);
  expect(result.options).toHaveLength(4);expect(new Set(result.options).size).toBe(4);
  for(const alternative of result.forbidden)expect(result.options).not.toContain(alternative);
 }
});

test('course sections and search reach new lessons without losing the selection',async({page})=>{
 await page.goto('/');await page.locator('.bottom-nav [data-value="course"]').click();
 await expect(page.locator('.lesson-card')).toHaveCount(60);
 await page.getByLabel('Раздел курса').selectOption('3');await expect(page.locator('.lesson-card')).toHaveCount(12);
 await page.getByLabel('Найти урок').fill('36');await expect(page.locator('.lesson-card')).toHaveCount(1);
 await page.locator('.lesson-card').click();await expect(page.locator('.lesson-head h1')).toHaveText(course.lessons[35].title);
 await page.getByRole('button',{name:'К списку глав',exact:true}).click();await expect(page.getByLabel('Найти урок')).toHaveValue('36');
 await page.getByLabel('Найти урок').fill('невозможныйпоиск123');await expect(page.locator('.lesson-card')).toHaveCount(0);
 await expect(page.locator('#courseCount')).toContainText('0 из 60');
 await page.getByRole('button',{name:'Сбросить поиск',exact:true}).click();await expect(page.locator('.lesson-card')).toHaveCount(60);
 await page.getByLabel('Раздел курса').selectOption('5');await expect(page.locator('.lesson-card')).toHaveCount(12);
 await page.getByLabel('Найти урок').fill('60');await page.locator('.lesson-card').click();
 await expect(page.locator('.dialogue-line')).toHaveCount(course.lessons[59].dialogue.length);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.screenshot({path:'test-results/chapter-60-phone.png',fullPage:true});
});

test('existing 1.1 progress survives the larger course and chapter 60 can be completed',async({page})=>{
 const word=course.lessons[0].vocab[0].id;
 const previous={version:1,steps:{'1':[0,1,2,3],'24':[0]},review:{[word]:{due:1,interval:2,reps:3}},mistakes:{[word]:{fails:2,streak:1}},favorites:[word],knownKana:['hiragana:あ'],knownKanji:['日'],history:{'2026-11-30':5},lastLesson:24,options:{speed:.8,showKana:true,romaji:false,goal:20}};
 await page.addInitScript(saved=>{if(!localStorage.getItem('nihongo-joy-v1'))localStorage.setItem('nihongo-joy-v1',JSON.stringify(saved));},previous);
 await page.goto('/');await expect(page.locator('.stat').first()).toContainText('5 / 240');
 await expect.poll(()=>page.evaluate(()=>state.lastLesson)).toBe(24);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('nihongo-joy-v1')))).toEqual(previous);
 await page.locator('.bottom-nav [data-value="course"]').click();await page.getByLabel('Найти урок').fill('60');await page.locator('.lesson-card').click();
 await page.locator('[data-action="stepDone"][data-value="0"]').click();await page.reload();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nihongo-joy-v1')));
 expect(saved.steps['60']).toEqual([0]);expect(saved.steps['1']).toEqual([0,1,2,3]);expect(saved.steps['24']).toEqual([0]);
 for(const key of ['review','mistakes','favorites','knownKana','knownKanji'])expect(saved[key]).toEqual(previous[key]);
 expect(saved.options).toEqual({...previous.options,inputMethod:'typing'});
 expect(saved.lastLesson).toBe(60);
 await page.locator('[data-action="lesson"]').first().click();await expect(page.locator('.lesson-head h1')).toHaveText(course.lessons[59].title);
});

test('recordings from each new block really play',async({page})=>{
 test.setTimeout(90000);await page.goto('/');
 for(const id of [25,37,49,60]){
  await page.locator('.bottom-nav [data-value="course"]').click();await page.getByLabel('Найти урок').fill(String(id));await page.locator('.lesson-card').click();
  await page.locator('.dialogue-line .listen').first().click();
  await expect.poll(()=>page.locator('#audio').evaluate(a=>a.currentTime),{timeout:15000}).toBeGreaterThan(0);
  await expect.poll(()=>page.locator('#audio').evaluate(a=>a.ended),{timeout:20000}).toBeTruthy();
  expect(await page.locator('#audio').evaluate(a=>a.error)).toBeNull();
 }
});
