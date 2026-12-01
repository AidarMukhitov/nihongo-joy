"""Compile authored content and an exact text-to-audio manifest. No network."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def load(name):
    return json.loads((ROOT / 'content' / name).read_text(encoding='utf-8-sig'))
def hid(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()[:20]

def speech_text(text):
    # Keep sentence context, but disambiguate readings important to this course.
    for source,reading in [('十分ぐらい','じゅっぷんぐらい'),('二十八歳','にじゅうはっさい'),('三つ目','みっつめ'),('一人','ひとり'),('何時','なんじ'),('Tシャツ','ティーシャツ')]:
        text=text.replace(source,reading)
    return text

rows = [
 ('あいうえお','a i u e o'),('かきくけこ','ka ki ku ke ko'),
 ('さしすせそ','sa shi su se so'),('たちつてと','ta chi tsu te to'),
 ('なにぬねの','na ni nu ne no'),('はひふへほ','ha hi fu he ho'),
 ('まみむめも','ma mi mu me mo'),('や ゆ よ','ya _ yu _ yo'),
 ('らりるれろ','ra ri ru re ro'),('わ   を','wa _ _ _ o'),('ん    ','n _ _ _ _')]
voiced = [('がぎぐげご','ga gi gu ge go'),('ざじずぜぞ','za ji zu ze zo'),('だぢづでど','da ji zu de do'),('ばびぶべぼ','ba bi bu be bo'),('ぱぴぷぺぽ','pa pi pu pe po')]
def katakana(s):
    return ''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)
def row_items(spec, kata=False):
    result=[]
    for chars, roman in spec:
        for ch,romaji in zip(chars,roman.split()):
            result.append(None if ch==' ' else {'ja':katakana(ch) if kata else ch,'kana':ch,'romaji':romaji})
    return result
def make_kana(kata=False):
    transform=katakana if kata else lambda s:s
    yoon=[]
    for base,r in [('き','ky'),('し','sh'),('ち','ch'),('に','ny'),('ひ','hy'),('み','my'),('り','ry'),('ぎ','gy'),('じ','j'),('び','by'),('ぴ','py')]:
        for small,v in [('ゃ','a'),('ゅ','u'),('ょ','o')]:
            yoon.append({'ja':transform(base+small),'kana':base+small,'romaji':r+v,'note':'Два знака образуют одну мору. Маленький знак не читается отдельно.'})
    extra=[{'ja':transform('っ'),'kana':'がっこう','romaji':'пауза','note':'Маленькая цу удваивает следующий согласный. В записи звучит целое слово がっこう — школа. Не произносите отдельное «цу».'},
           {'ja':transform('ゃ'),'kana':'きゃく','romaji':'мал. ya','note':'Маленькая я: сочетание きゃ в きゃく (гость). Не самостоятельный слог.'},
           {'ja':transform('ゅ'),'kana':'きゅう','romaji':'мал. yu','note':'Маленькая ю: きゅう — девять; きゅ и долгота у занимают две моры.'},
           {'ja':transform('ょ'),'kana':'きょう','romaji':'мал. yo','note':'Маленькая ё: きょう — сегодня, две моры.'}]
    if kata:
        extra.append({'ja':'ー','kana':'コーヒー','romaji':'долгота','note':'Черта продлевает предыдущий гласный. Пример в аудио: コーヒー — кофе, четыре моры.'})
        for ch,roman in [('ファ','fa'),('フィ','fi'),('フェ','fe'),('フォ','fo'),('ティ','ti'),('ディ','di'),('トゥ','tu'),('ドゥ','du'),('チェ','che'),('シェ','she'),('ジェ','je'),('ウィ','wi'),('ウェ','we'),('ウォ','wo'),('ヴァ','va'),('ヴィ','vi'),('ヴ','vu'),('ヴェ','ve'),('ヴォ','vo')]:
            extra.append({'ja':ch,'kana':ch,'romaji':roman,'note':'Сочетание для заимствований. Встречаются варианты произношения; слушай образец слова, когда встретишь его в речи.'})
    else:
        for ch,reading,roman,note in [('は','こんにちは','wa (частица)','В качестве частицы は читается wa. В аудио — приветствие こんにちは. В обычных слогах は читается ha.'),('へ','駅へ行きます','e (частица)','Частица направления へ читается e. В аудио — 駅へ行きます, еду на станцию. В обычных слогах へ читается he.'),('を','水を飲みます','o (частица)','Частица объекта を обычно произносится o. В аудио — 水を飲みます, пью воду.')]:
            extra.append({'ja':ch,'kana':reading,'romaji':roman,'note':note})
    return {'basic':row_items(rows,kata),'voiced':row_items(voiced,kata),'yoon':yoon,'extra':extra}

def main():
    lessons=sorted([lesson for source in sorted((ROOT/'content').glob('lessons-*.json')) for lesson in load(source.name)],key=lambda lesson:lesson['id'])
    kanji=load('kanji.json'); pronunciation=load('pronunciation.json')
    result={'version':1,'releaseVersion':'1.2.0','sections':load('course-sections.json'),'lessons':lessons,'kanji':kanji,'pronunciation':pronunciation,'kana':{'hiragana':make_kana(),'katakana':make_kana(True)}}
    manifest={}
    def attach(item,text):
        key=hid('tohoku-f01-neutral|'+text)
        item['audio']=key
        manifest[key]={'text':text,'voice':'tohoku-f01-neutral','synthetic':True,'file':'audio/'+key+'.mp3'}
    for lesson in lessons:
        for item in lesson['dialogue']: attach(item,speech_text(item.get('speech',item['ja'])))
        for item in lesson['vocab']:
            item['id']='w_'+hid(item['ja']+'|'+item['kana']+'|'+item['ru'])
            attach(item,item['kana'])
    for item in kanji: attach(item,item['kana'])
    for item in pronunciation:
        for example in item['examples']:attach(example,example['ja'])
    for table in result['kana'].values():
        for group_name,group in table.items():
            for item in group:
                if item:
                    # Isolated alphabet は/へ are ha/he, distinct from particles.
                    text=item['kana']
                    if group_name=='basic':text={'は':'ハ','へ':'ヘ','を':'オ'}.get(text,text)
                    attach(item,text)
    result['stats']={'chapters':len(lessons),'activities':len(lessons)*4,'audioCount':len(manifest),'vocabCount':len({w['id'] for l in lessons for w in l['vocab']}),'kanjiCount':len(kanji)}
    (ROOT/'web').mkdir(exist_ok=True)
    for name,value in [('course.json',result),('audio-manifest.json',manifest)]:
        (ROOT/'web'/name).write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(result['stats']))
if __name__=='__main__':main()
