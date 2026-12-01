"""Generate and validate distributable MP3s with a pinned CC BY 4.0 HTS voice."""
import concurrent.futures
import hashlib
import json
import os
import subprocess
import tempfile
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REV='8e3306021db135c265f5eda5f062dc489707ddf8'
BASE=f'https://raw.githubusercontent.com/icn-lab/htsvoice-tohoku-f01/{REV}/'
MODEL=ROOT/'.tools'/'tohoku-f01-neutral.htsvoice'
DICT=Path('/var/lib/mecab/dic/open-jtalk/naist-jdic')

def render(pair):
    key,item=pair;out=ROOT/'web'/item['file']
    if not out.exists():
        with tempfile.TemporaryDirectory() as temp:
            wav=Path(temp)/'speech.wav'
            subprocess.run(['open_jtalk','-x',str(DICT),'-m',str(MODEL),'-r','0.95','-ow',str(wav)],input=item['text'].encode('utf-8'),check=True,capture_output=True,timeout=45)
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','64k',str(out)],check=True,timeout=45)
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(out)],text=True,timeout=15))
    if duration<0.1:raise ValueError(f'Empty audio: {key}')
    subprocess.run(['ffmpeg','-v','error','-i',str(out),'-f','null','-'],check=True,capture_output=True,timeout=20)
    return key,{**item,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'durationSeconds':round(duration,3),'voiceRevision':REV}

def main():
    MODEL.parent.mkdir(exist_ok=True);(ROOT/'web'/'audio').mkdir(exist_ok=True)
    if not MODEL.exists():urllib.request.urlretrieve(BASE+MODEL.name,MODEL)
    manifest=json.loads((ROOT/'web'/'audio-manifest.json').read_text(encoding='utf-8'))
    completed={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(4,os.cpu_count() or 2)) as pool:
        for i,(key,value) in enumerate(pool.map(render,manifest.items()),1):
            completed[key]=value
            if i%50==0:print(f'Audio {i}/{len(manifest)}',flush=True)
    (ROOT/'web'/'audio-manifest.json').write_text(json.dumps(completed,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'audioFiles':len(completed),'seconds':round(sum(v['durationSeconds'] for v in completed.values())),'bytes':sum((ROOT/'web'/v['file']).stat().st_size for v in completed.values()),'voiceSHA256':hashlib.sha256(MODEL.read_bytes()).hexdigest()}))
if __name__=='__main__':main()
