const {test,expect}=require('@playwright/test');

const action=(name,value)=>`[data-action="${name}"][data-value="${value}"]`;
async function open(page){
 await page.goto('/');
 await expect(page.locator(action('trainingStart','daily'))).toBeVisible();
}
// Select a known question without bypassing the real input, grading or storage code.
async function question(page,ja,fixture){
 return page.evaluate(({ja,fixture})=>{
  const word=fixture||vocab.find(w=>w.ja===ja);
  if(!word)throw Error('Missing course word: '+ja);
  C.practicePool=()=>[word];JoyTraining.start('recall');
  return word;
 },{ja,fixture});
}
async function key(page,row,kana){
 await page.locator(action('kanaRow',row)).click();
 await page.locator(action('kanaInsert',kana)).click();
}
async function submit(page){await page.locator('#trainingForm button[type="submit"]').click();}

test('ordinary Latin typing becomes Japanese and grades the same word',async({page})=>{
 await open(page);
 const examples=[
  {latin:'sushi',kana:'すし',fixture:{id:'w_00000000000000000001',ja:'寿司',kana:'すし',ru:'Суши'}},
  {latin:'gakkou',kana:'がっこう',fixture:{id:'w_00000000000000000002',ja:'学校',kana:'がっこう',ru:'Школа'}},
  {latin:'ko-hi-',kana:'こーひー',ja:'コーヒー'},
  {latin:'kippu',kana:'きっぷ',ja:'切符'},
  {latin:'shashin',kana:'しゃしん',ja:'写真'}
 ];
 for(const example of examples){
  const word=await question(page,example.ja,example.fixture);
  await page.locator('#trainingAnswer').fill(example.latin);
  if(!example.latin.endsWith('n'))await expect(page.locator('#trainingPreview')).toContainText(example.kana);
  await submit(page);
  await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
  expect(await page.evaluate(id=>({review:state.review[id],mistake:state.mistakes[id]}),word.id))
   .toMatchObject({review:{reps:1,interval:1}});
  expect(await page.evaluate(id=>state.mistakes[id],word.id)).toBeUndefined();
 }
});

test('unfinished Latin or Russian keyboard text is explained without charging an error',async({page})=>{
 await open(page);await question(page,'コーヒー');
 const before=await page.evaluate(()=>{save();return JSON.stringify(state);});
 const stored=await page.evaluate(()=>localStorage.getItem('nihongo-joy-v1'));
 for(const value of ['gak','sh','кофе']){
  await page.locator('#trainingAnswer').fill(value);await submit(page);
  await expect(page.locator('.feedback')).toHaveCount(0);
  await expect(page.locator('#trainingInputStatus')).not.toBeEmpty();
  await expect(page.locator('#trainingAnswer')).toHaveValue(value);
  expect(await page.evaluate(()=>JSON.stringify(state))).toBe(before);
  expect(await page.evaluate(()=>localStorage.getItem('nihongo-joy-v1'))).toBe(stored);
 }
 await page.locator('#trainingAnswer').fill('ko-hi-');await submit(page);
 await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
});

test('built-in kana keys answer without a Japanese keyboard at 360 px',async({page})=>{
 await page.setViewportSize({width:360,height:800});await open(page);await question(page,'切符');
 await page.locator(action('trainingInputMode','kana')).click();
 await expect(page.locator('#trainingAnswer')).toHaveAttribute('readonly','');
 await expect(page.locator('#trainingAnswer')).toHaveAttribute('inputmode','none');
 await key(page,'k','き');await key(page,'small','っ');await key(page,'p','ぷ');
 await expect(page.locator('#trainingAnswer')).toHaveValue('きっぷ');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.screenshot({path:'test-results/keyboard-phone.png',fullPage:true});
 await submit(page);await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
 await expect(page.locator('#trainingAnswer')).toBeDisabled();
 expect(await page.locator('[data-action="kanaInsert"]').evaluateAll(buttons=>buttons.every(b=>b.disabled))).toBeTruthy();
});

test('kana edits respect selection, voiced rows, small signs and katakana long vowels',async({page})=>{
 await open(page);await question(page,'コーヒー');await page.locator(action('trainingInputMode','kana')).click();
 await key(page,'k','か');await key(page,'g','が');
 await page.locator('#trainingAnswer').evaluate(input=>{input.focus();input.setSelectionRange(0,1);});
 await key(page,'k','き');await expect(page.locator('#trainingAnswer')).toHaveValue('きが');
 await page.locator('#trainingAnswer').evaluate(input=>{input.focus();input.setSelectionRange(0,1);});
 await page.locator(action('kanaEdit','backspace')).click();await expect(page.locator('#trainingAnswer')).toHaveValue('が');
 await page.locator('#trainingAnswer').evaluate(input=>{input.focus();input.setSelectionRange(0,0);});
 await key(page,'small','ゃ');await expect(page.locator('#trainingAnswer')).toHaveValue('ゃが');
 await page.locator(action('kanaEdit','clear')).click();await expect(page.locator('#trainingAnswer')).toHaveValue('');
 await page.locator(action('kanaScript','katakana')).click();
 await key(page,'k','コ');await key(page,'w','ー');await key(page,'h','ヒ');await key(page,'w','ー');
 await expect(page.locator('#trainingAnswer')).toHaveValue('コーヒー');
 await submit(page);await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
});

test('keyboard preference survives reopening and typing mode preserves Japanese text',async({page})=>{
 await open(page);await question(page,'水');await page.locator(action('trainingInputMode','kana')).click();
 await page.reload();await expect(page.locator(action('trainingStart','daily'))).toBeVisible();await question(page,'水');
 await expect(page.locator('#trainingAnswer')).toHaveAttribute('readonly','');
 expect(await page.evaluate(()=>state.options.inputMethod)).toBe('kana');
 await key(page,'m','み');await key(page,'z','ず');
 await page.locator(action('trainingInputMode','typing')).click();
 await expect(page.locator('#trainingAnswer')).not.toHaveAttribute('readonly');
 await expect(page.locator('#trainingAnswer')).toHaveValue('みず');
 await submit(page);await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
 await page.reload();await expect(page.locator(action('trainingStart','daily'))).toBeVisible();await question(page,'水');
 await expect(page.locator('#trainingAnswer')).not.toHaveAttribute('readonly');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('nihongo-joy-v1')).options.inputMethod)).toBe('typing');
});

test('Japanese IME composition cannot submit or grade a partial answer',async({page})=>{
 await open(page);const word=await question(page,'水');const before=await page.evaluate(()=>JSON.stringify(state));
 await page.locator('#trainingAnswer').dispatchEvent('compositionstart',{data:''});
 await page.locator('#trainingAnswer').evaluate(input=>{input.value='m';input.dispatchEvent(new InputEvent('input',{bubbles:true,data:'m',inputType:'insertCompositionText',isComposing:true}));});
 await page.locator('#trainingAnswer').dispatchEvent('keydown',{key:'Enter',isComposing:true});
 await page.locator('#trainingForm').evaluate(form=>form.requestSubmit());
 await expect(page.locator('.feedback')).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify(state))).toBe(before);
 await page.locator('#trainingAnswer').evaluate((input,kana)=>{input.value=kana;input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:kana}));input.dispatchEvent(new InputEvent('input',{bubbles:true,data:kana,inputType:'insertText',isComposing:false}));},word.kana);
 await expect(page.locator('#trainingAnswer')).toHaveValue('みず');
 await submit(page);await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
});

test('an exact Japanese card spelling containing IC stays valid without weakening invalid-input protection',async({page})=>{
 await open(page);const word=await question(page,'交通系ICカード');
 const before=await page.evaluate(()=>{save();return JSON.stringify(state);});
 for(const value of ['交通系IXカード','交通系IC','koutsuukeiaish']){
  await page.locator('#trainingAnswer').fill(value);await submit(page);
  await expect(page.locator('.feedback')).toHaveCount(0);
  await expect(page.locator('#trainingInputStatus')).not.toBeEmpty();
  expect(await page.evaluate(()=>JSON.stringify(state))).toBe(before);
 }
 await page.locator('#trainingAnswer').fill(word.ja);await submit(page);
 await expect(page.locator('.feedback')).toContainText('Верно, самостоятельно');
 await expect(page.locator('#trainingAnswer')).toHaveValue(word.ja);
 await expect(page.locator('#trainingPreview')).toHaveText(word.ja);
 expect(await page.evaluate(id=>({review:state.review[id],mistake:state.mistakes[id]}),word.id))
  .toMatchObject({review:{reps:1,interval:1}});
 expect(await page.evaluate(id=>state.mistakes[id],word.id)).toBeUndefined();
});
