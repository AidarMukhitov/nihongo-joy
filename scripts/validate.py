"""Mechanical content gates; does not claim linguistic or native-speaker review."""
import hashlib
import json
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'web/course.json').read_text(encoding='utf-8'))
m=json.loads((ROOT/'web/audio-manifest.json').read_text(encoding='utf-8'))
assert [x['id'] for x in d['lessons']]==list(range(1,25)), 'Expected 24 ordered chapters'
assert len(d['kanji'])>=100 and len({x['char'] for x in d['kanji']})==len(d['kanji'])
assert len(d['pronunciation'])==12
for name in ['hiragana','katakana']:
    basic=[x['ja'] for x in d['kana'][name]['basic'] if x]
    assert len(basic)==46 and len(set(basic))==46
for l in d['lessons']:
    assert len(l['dialogue'])>=6 and len(l['vocab'])>=10 and len(l['grammar'])>=3 and len(l['tips'])>=2
    assert len(l['quiz'])==3 and l['mission'] and l['goal']
    for q in l['quiz']:
        assert len(q['options'])==4 and len(set(q['options']))==4 and 0<=q['answerIndex']<4 and q['explanation']
    for line in l['dialogue']:
        assert line['speaker'] in ['A','B'] and line['ja'] and line['kana'] and line['ru']
references=set()
def walk(x):
    if isinstance(x,dict):
        if 'audio' in x: references.add(x['audio'])
        for v in x.values():walk(v)
    elif isinstance(x,list):
        for v in x:walk(v)
walk(d)
assert references==set(m), 'Audio manifest mismatch'
if '--audio' in sys.argv:
    for key,item in m.items():
        p=ROOT/'web'/item['file'];assert p.is_file() and p.stat().st_size>500, key
        assert hashlib.sha256(p.read_bytes()).hexdigest()==item['sha256'],key
        assert item['durationSeconds']>=.1,key
        assert item['peakDb']>=-60,key
print(json.dumps({'chapters':24,'activities':96,'kanji':len(d['kanji']),'hiragana':46,'katakana':46,'pronunciationTopics':12,'audioReferences':len(references),'audioFilesChecked':'--audio' in sys.argv}))
