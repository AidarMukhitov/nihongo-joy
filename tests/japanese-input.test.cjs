const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const I = require('../web/japanese-input.js');
const C = require('../web/core.js');

function complete(source, expected) {
  assert.deepEqual(I.convert(source, { final: true }), { text: expected, pending: '', invalid: '' }, source);
}

test('ordinary spelling, case and fullwidth Latin work without a keyboard dependency', () => {
  for (const [source, expected] of [
    ['arigatou', 'ありがとう'], ['NIHONGO', 'にほんご'], ['ｋｏｎｎｉｃｈｉｈａ', 'こんにちは'],
    ['tabemasu', 'たべます'], ['enpitsu', 'えんぴつ'], ['hajimemashite', 'はじめまして']
  ]) complete(source, expected);
  assert.deepEqual(I.convert(''), { text: '', pending: '', invalid: '' });
});

test('Hepburn and IME aliases preserve distinct Japanese spellings', () => {
  for (const [source, expected] of [
    ['shi si chi ti tsu tu fu hu ji zi', 'し し ち ち つ つ ふ ふ じ じ'],
    ['sha sya shu syu sho syo', 'しゃ しゃ しゅ しゅ しょ しょ'],
    ['cha tya cya chu tyu cyu cho tyo cyo', 'ちゃ ちゃ ちゃ ちゅ ちゅ ちゅ ちょ ちょ ちょ'],
    ['ja jya zya ju jyu zyu jo jyo zyo', 'じゃ じゃ じゃ じゅ じゅ じゅ じょ じょ じょ'],
    ['di du dya dyu dyo', 'ぢ づ ぢゃ ぢゅ ぢょ'],
    ['gya gyu gyo bya byu byo pya pyu pyo', 'ぎゃ ぎゅ ぎょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ']
  ]) complete(source, expected);
});

test('small kana and borrowed syllables can be entered explicitly', () => {
  complete('xa xi xu xe xo xya xyu xyo xtsu xtu', 'ぁ ぃ ぅ ぇ ぉ ゃ ゅ ょ っ っ');
  complete('la li lu le lo lya lyu lyo ltsu ltu', 'ぁ ぃ ぅ ぇ ぉ ゃ ゅ ょ っ っ');
  complete('fa fi fe fo thi dhi she che je wi we va vi vu ve vo',
    'ふぁ ふぃ ふぇ ふぉ てぃ でぃ しぇ ちぇ じぇ うぃ うぇ ゔぁ ゔぃ ゔ ゔぇ ゔぉ');
});

test('doubled consonants and tch produce small tsu without discarding unknown letters', () => {
  for (const [source, expected] of [
    ['gakkou', 'がっこう'], ['kitte', 'きって'], ['zasshi', 'ざっし'],
    ['matcha', 'まっちゃ'], ['maccha', 'まっちゃ'], ['happyou', 'はっぴょう'],
    ['issho', 'いっしょ'], ['yukkuri', 'ゆっくり']
  ]) complete(source, expected);
  assert.deepEqual(I.convert('qq'), { text: 'qq', pending: '', invalid: 'qq' });
  assert.deepEqual(I.convert('kk'), { text: 'っk', pending: 'k', invalid: '' });
});

test('n resolution supports explicit separation and completion without breaking nya or nna', () => {
  for (const [source, expected] of [
    ['san', 'さん'], ['sann', 'さん'], ['onna', 'おんな'], ['konnichiwa', 'こんにちわ'],
    ['konnya', 'こんにゃ'], ['nyan', 'にゃん'], ["kin'en", 'きんえん'],
    ["shin'you", 'しんよう'], ["shin'ya", 'しんや'], ['shinbun', 'しんぶん'],
    ['nn', 'ん'], ['nnn', 'んん'], ['nnnn', 'んん'], ['san desu', 'さん です']
  ]) complete(source, expected);
  assert.deepEqual(I.convert('san'), { text: 'さn', pending: 'n', invalid: '' });
  assert.deepEqual(I.convert('nn'), { text: 'ん', pending: '', invalid: '' });
});

test('incomplete suffixes remain visible and are never silently graded as kana', () => {
  for (const suffix of ['k', 'sh', 'ny', 'ky', 'xt', 'lts']) {
    const expected = { text: 'あ' + suffix, pending: suffix, invalid: '' };
    assert.deepEqual(I.convert('a' + suffix), expected);
    assert.deepEqual(I.convert('a' + suffix, { final: true }), expected);
  }
  assert.deepEqual(I.convert('mat'), { text: 'まt', pending: 't', invalid: '' });
  assert.deepEqual(I.convert('match'), { text: 'まっch', pending: 'ch', invalid: '' });
});

test('Japanese text, halfwidth kana, numbers and punctuation survive mixed input', () => {
  complete('日本のgakkou。カタカナ ｶﾞｯｺｳ 3 三', '日本のがっこう。カタカナ ｶﾞｯｺｳ 3 三');
  complete('か\u3099 々 𠮷', 'か\u3099 々 𠮷');
  complete('ko-hi-', 'こーひー');
  complete('ＳＵ－ＰＡ－', 'すーぱー');
});

test('unsupported input remains visible and blocks valid conversion', () => {
  assert.deepEqual(I.convert('кофе'), { text: 'кофе', pending: '', invalid: 'кофе' });
  assert.deepEqual(I.convert('aQ🙂k'), { text: 'あQ🙂k', pending: 'k', invalid: 'Q🙂' });
  assert.deepEqual(I.convert('<a>'), { text: '<あ>', pending: '', invalid: '<>' });
  assert.deepEqual(I.convert('①'), { text: '①', pending: '', invalid: '①' });
  assert.deepEqual(I.convert('İa'), { text: 'İあ', pending: '', invalid: 'İ' });
});

test('recomputing after edits is deterministic and does not infer a course answer', () => {
  const prefixes = ['g', 'ga', 'gak', 'gakk', 'gakko', 'gakkou', 'gakko', 'ga'];
  const expected = ['g', 'が', 'がk', 'がっk', 'がっこ', 'がっこう', 'がっこ', 'が'];
  assert.deepEqual(prefixes.map(value => I.convert(value).text), expected);
  for (const [short, long] of [['obasan', 'obaasan'], ['kyo', 'kiyo'], ['kite', 'kitte'], ['ji', 'di'], ['zu', 'du'], ['wa', 'ha'], ['ko-hi-', 'kohi']]) {
    const left = I.convert(short, { final: true }).text;
    const right = I.convert(long, { final: true }).text;
    assert.notEqual(C.normalizeAnswer(left), C.normalizeAnswer(right), short + ' / ' + long);
  }
  assert.equal(C.matchesAnswer(I.convert('gakkou').text, { ja: '学校', kana: 'がっこう' }), true);
  assert.equal(C.matchesAnswer(I.convert('gakou').text, { ja: '学校', kana: 'がっこう' }), false);
  complete('ou oo uu', 'おう おお うう');
});

test('browser global works without CommonJS or any network service', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../web/japanese-input.js'), 'utf8'), context);
  assert.equal(context.JoyJapaneseInput.convert('sushi').text, 'すし');
});
