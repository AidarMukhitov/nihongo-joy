const{test,expect}=require('@playwright/test');
const course=require('../../web/course.json');
async function practice(page){await page.goto('/');await expect(page.locator('[data-action="trainingStart"][data-value="daily"]')).toBeVisible();await page.locator('.bottom-nav [data-value="practice"]').click();}
test('dictation, mistake persistence and two independent rounds',async({page})=>{
 await practice(page);await page.locator('[data-action="trainingStart"][data-value="dictation"]').click();
 await page.locator('#trainingAnswer').fill('wrong');await page.locator('#trainingForm button[type="submit"]').click();await expect(page.locator('.feedback')).toContainText('Пока не совпало');
 const mistake=await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('nihongo-joy-v1')).mistakes)[0]);
 await page.reload();await page.locator('.bottom-nav [data-value="practice"]').click();
 for(let i=0;i<2;i++){
  await page.locator('[data-action="trainingStart"][data-value="mistakes"]').click();
  const word=await page.evaluate(id=>vocab.find(w=>w.id===id),mistake);
  await page.locator('#trainingAnswer').fill(word.kana);await page.locator('#trainingForm button[type="submit"]').click();await expect(page.locator('.feedback')).toContainText('Верно');
  const count=await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('nihongo-joy-v1')).mistakes).length);expect(count).toBe(i===0?1:0);
  await page.getByRole('button',{name:'К практике',exact:true}).click();
 }
});
test('revealing answer cannot earn success and IME input remains intact',async({page})=>{
 await practice(page);await page.locator('[data-action="trainingStart"][data-value="recall"]').click();
 await expect(page.locator('#app .listen')).toHaveCount(0);
 await page.locator('#trainingAnswer').fill('か');await page.locator('#trainingAnswer').dispatchEvent('keydown',{key:'Enter',isComposing:true});await expect(page.locator('.feedback')).toHaveCount(0);
 await page.locator('[data-action="trainingReveal"]').click();await expect(page.locator('.feedback')).toContainText('Разберём');
 expect(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('nihongo-joy-v1')).mistakes).length)).toBe(1);
 await expect(page.locator('#trainingAnswer')).toBeDisabled();
});
test('all 60 chapters, both roles and 12 pronunciation topics have usable content',async({page})=>{
 test.setTimeout(180000);
 expect(course.lessons).toHaveLength(60);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await practice(page);
 for(const chapter of course.lessons){const id=chapter.id;
  await page.locator('.bottom-nav [data-value="course"]').click();await page.locator(`[data-action="lesson"][data-value="${id}"]`).click();await expect(page.locator('.dialogue-line')).toHaveCount(chapter.dialogue.length);
  for(const step of [1,2,3]){await page.locator(`[data-action="step"][data-value="${step}"]`).click();await expect(page.locator('#app')).not.toBeEmpty();}
  for(const role of ['A','B']){await page.locator(`[data-action="role"][data-value="${role}"]`).click();await expect(page.locator('.speak-line')).toHaveCount(chapter.dialogue.filter(line=>line.speaker===role).length);}
 }
 await page.locator('.bottom-nav [data-value="practice"]').click();await page.locator('[data-action="pronunciation"]').click();await expect(page.locator('#app details')).toHaveCount(12);expect(errors).toEqual([]);
});
test('malformed backup leaves progress intact and exports mistakes',async({page})=>{
 await practice(page);await page.evaluate(()=>{C.complete(state,1,0);C.recordAnswer(state,vocab[0].id,false);save();});const before=await page.evaluate(()=>localStorage.getItem('nihongo-joy-v1'));
 await page.evaluate(()=>window.importNativeProgress('{broken'));expect(await page.evaluate(()=>localStorage.getItem('nihongo-joy-v1'))).toBe(before);
 await page.getByRole('button',{name:'Настройки',exact:true}).click();const download=page.waitForEvent('download');await page.locator('[data-action="export"]').click();const file=await download;expect(file.suggestedFilename()).toBe('nihongo-joy-progress.json');
 const stream=await file.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);const exported=JSON.parse(Buffer.concat(chunks).toString());expect(Object.keys(exported.mistakes)).toHaveLength(1);expect(exported.steps['1']).toEqual([0]);
});
