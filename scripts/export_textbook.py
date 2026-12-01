"""Export the actual app curriculum to an accessible printable HTML textbook."""
import html
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'web/course.json').read_text(encoding='utf-8'));e=html.escape
parts=[f'<h1>Nihongo Joy<br>Японский в радость</h1><p>Авторский начальный курс повседневного общения. Русские объяснения, японские примеры, практика и ответы.</p><p>{len(d["lessons"])} глав · {len(d["lessons"])*4} этапов в приложении · три системы письма · произношение.</p><p>Версия 1.2, 2026. Синтетическое аудио доступно в приложении и в отдельном архиве выпуска. Учебник не проходил профессиональную редактуру носителем и не подтверждает экзаменационный уровень.</p><h2>Как заниматься</h2><p>Слушай диалог, открывай перевод, замечай полезные выражения, затем отвечай без подсказки. 10–15 минут достаточно для одного небольшого этапа. Возвращайся к трудному, не наказывая себя за ошибки. Письменность изучай параллельно с общением.</p><h2>Содержание</h2><ol>']
parts.extend(f'<li>{e(l["title"])}</li>' for l in d['lessons']);parts.append('</ol><h1>Письменность</h1><p>Хирагана и катакана — две системы каны; кандзи — иероглифы. У кандзи чтение определяется конкретным словом. Ромадзи здесь служит временной опорой.</p>')
for name,title in [('hiragana','Хирагана'),('katakana','Катакана')]:
    parts.append('<h2>'+title+'</h2>')
    for group in ['basic','voiced','yoon','extra']:
        parts.append('<div class="kana">'+''.join(f'<span><b>{e(x["ja"])}</b> {e(x["romaji"])}</span>' for x in d['kana'][name][group] if x)+'</div>')
for topic in d['pronunciation']:
    parts.append(f'<h2>{e(topic["title"])}</h2><p>{e(topic["body"])}</p>')
    parts.extend(f'<p class="example">{e(x["ja"])} ({e(x["kana"])}) — {e(x["ru"])}</p>' for x in topic['examples'])
for l in d['lessons']:
    parts.append(f'<h1>Глава {l["id"]}. {e(l["title"])}</h1><p><strong>Умею:</strong> {e(l["goal"])}</p><h2>1. Слушаем и понимаем</h2>')
    parts.extend(f'<div class="line"><b>{e(x["speaker"])}:</b> <span lang="ja">{e(x["ja"])}</span><br><small>{e(x["kana"])}</small><br>{e(x["ru"])}</div>' for x in l['dialogue'])
    parts.append('<h2>2. Слова</h2><table><tr><th>Слово</th><th>Чтение</th><th>Значение</th></tr>')
    parts.extend(f'<tr><td lang="ja">{e(x["ja"])}</td><td>{e(x["kana"])}</td><td>{e(x["ru"])}</td></tr>' for x in l['vocab']);parts.append('</table><h2>3. Разбираемся</h2>')
    parts.extend(f'<p>{e(p)}</p>' for p in l['grammar']);parts.extend(f'<aside>{e(p)}</aside>' for p in l['tips'])
    parts.append('<h3>Проверь себя</h3>')
    for i,q in enumerate(l['quiz'],1):parts.append(f'<p><b>{i}. {e(q["question"])}</b><br>'+ '<br>'.join(f'{j+1}) {e(x)}' for j,x in enumerate(q['options']))+'</p>')
    parts.append(f'<h2>4. Говорим</h2><p>{e(l["mission"])}</p><p>Запиши свою попытку в приложении. Сравни длительность гласных, паузы и понятность. Затем повтори ситуацию с другими словами.</p><h3>Ответы и объяснения</h3>')
    parts.extend(f'<p>{i}. {e(q["options"][q["answerIndex"]])}<br>{e(q["explanation"])}</p>' for i,q in enumerate(l['quiz'],1))
parts.append('<h1>Кандзи через слова</h1><p>Распространённые чтения приведены выборочно. Мнемоники — придуманные ассоциации для памяти, не историческая этимология знака.</p>')
for k in d['kanji']:parts.append(f'<div class="kanji"><h2>{e(k["char"])} — {e(k["meaning"])}</h2><p>Он: {e(k["on"])} · Кун: {e(k["kun"])}</p><p><b>{e(k["word"])}</b> ({e(k["kana"])}) — {e(k["translation"])}</p><p>{e(k["hint"])}</p></div>')
parts.append('<h1>Материалы и права</h1><p>Авторские учебные материалы: Nihongo Joy contributors, CC BY 4.0. Аудио: синтез Open JTalk, голос tohoku-f01 © 2015 Intelligent Communication Network (Ito-Nose) Laboratory, Tohoku University, CC BY 4.0. Японские тексты синтезированы и преобразованы в MP3. Подробнее: THIRD_PARTY_NOTICES.md.</p><p>Методические ориентиры: https://www.irodori.jpf.go.jp/en/about.html и https://www.marugoto.jpf.go.jp/en/ . Их учебники и аудио не скопированы. Репозиторий проекта: https://github.com/AidarMukhitov/nihongo-joy . Установка: раздел Releases и инструкция INSTALL-ANDROID.md.</p>')
style='body{font-family:Arial,"Noto Sans CJK JP",sans-serif;line-height:1.55;color:#183a36;max-width:850px;margin:40px auto;padding:0 24px}h1{break-before:page;font-size:30px;line-height:1.3}h1:first-child{break-before:auto}h2{font-size:21px;margin-top:24px}p{white-space:pre-line}.line,aside{border-left:3px solid #6b9b87;padding:10px 15px;margin:10px 0;break-inside:avoid}.line span{font-size:19px}small{color:#586963}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #b9ccc2;padding:8px;text-align:left}.kana{display:flex;flex-wrap:wrap;gap:8px;margin:15px 0}.kana span{padding:7px;border:1px solid #b9ccc2;min-width:65px}.kana b{font-size:24px}.kanji{break-inside:avoid;border-bottom:1px solid #b9ccc2;padding:5px 0}.example{background:#edf5ee;padding:10px}@page{size:A4;margin:18mm}'
(ROOT/'web/textbook.html').write_text('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Nihongo Joy — учебник</title><style>'+style+'</style><body>'+''.join(parts)+'</body></html>',encoding='utf-8')
print('Exported full printable textbook from app curriculum')
