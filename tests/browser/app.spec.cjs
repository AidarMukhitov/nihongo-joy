const {test,expect}=require('@playwright/test');
test('phone navigation, kana, kanji and all chapter stages render',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 await expect(page.getByRole('heading',{name:/Японский/})).toBeVisible();
 await page.screenshot({path:'test-results/home-android-size.png',fullPage:true});
 await page.locator('.bottom-nav [data-value="scripts"]').click();
 await expect(page.locator('.kana-tile')).toHaveCount(46);
 await page.locator('[data-action="kana"]').first().click();await expect(page.locator('dialog')).toBeVisible();await page.getByRole('button',{name:'Знак знаком',exact:true}).click();
 await expect(page.locator('.kana-tile.learned')).toHaveCount(1);
 await page.locator('[data-action="scriptTab"][data-value="kanji"]').click();await expect(page.locator('.kanji-grid button')).toHaveCount(100);
 await page.locator('.bottom-nav [data-value="course"]').click();await expect(page.locator('.lesson-card')).toHaveCount(60);
 await page.locator('.lesson-card').first().click();await expect(page.locator('.dialogue-line')).toHaveCount(6);
 for(const s of ['1','2','3']){await page.locator('[data-action="step"][data-value="'+s+'"]').click();await expect(page.locator('#app')).not.toBeEmpty();}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();expect(errors).toEqual([]);
});
test('real audio decodes and plays, search/favorites persist after restart',async({page})=>{
 await page.goto('/');await page.locator('.bottom-nav [data-value="dictionary"]').click();
 await page.locator('#wordSearch').fill('コーヒー');await expect(page.locator('.vocab-row')).not.toHaveCount(0);
 await page.locator('.vocab-row .listen').first().click();await expect.poll(()=>page.locator('#audio').evaluate(a=>a.currentTime),{timeout:10000}).toBeGreaterThan(0);
 await page.locator('.vocab-row .star').first().click();await page.reload();await page.locator('.bottom-nav [data-value="dictionary"]').click();await page.locator('[data-action="filterWords"][data-value="favorites"]').click();await expect(page.locator('.vocab-row')).toHaveCount(1);
});
test('lesson completion is retained and words enter review queue',async({page})=>{
 await page.goto('/');await page.locator('[data-action="lesson"]').first().click();await page.locator('[data-action="stepDone"][data-value="0"]').click();await page.locator('[data-action="addWords"]').click();await page.reload();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('nihongo-joy-v1')));expect(state.steps['1']).toEqual([0]);expect(Object.keys(state.review).length).toBe(10);
 await page.locator('[data-action="review"]').first().click();await expect(page.locator('.flashcard')).toBeVisible();await page.locator('[data-action="reveal"]').click();await page.locator('[data-action="grade"][data-value="2"]').click();
 expect(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('nihongo-joy-v1')).review).filter(x=>x.due>0).length)).toBe(1);
});
test('questions lock after answering and give explanations',async({page})=>{
 await page.goto('/');await page.locator('[data-action="quiz"][data-value="listening"]').first().click();await page.locator('.answer').first().click();await expect(page.locator('.feedback')).toBeVisible();await expect(page.locator('.answer').first()).toBeDisabled();await page.locator('[data-action="nextQuestion"]').click();await expect(page.locator('.answer').first()).toBeEnabled();
});
