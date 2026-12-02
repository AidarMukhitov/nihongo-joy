(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JoyJapaneseInput = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // This is an input method, not an answer checker. It never consults course words.
  const kana = Object.create(null);
  function row(keys, values) {
    const characters = values.split(' ');
    keys.split(' ').forEach((key, index) => { kana[key] = characters[index]; });
  }
  row('a i u e o', 'あ い う え お');
  row('ka ki ku ke ko', 'か き く け こ');
  row('ga gi gu ge go', 'が ぎ ぐ げ ご');
  row('sa shi su se so si', 'さ し す せ そ し');
  row('za ji zu ze zo zi', 'ざ じ ず ぜ ぞ じ');
  row('ta chi tsu te to ti tu', 'た ち つ て と ち つ');
  row('da di du de do', 'だ ぢ づ で ど');
  row('na ni nu ne no', 'な に ぬ ね の');
  row('ha hi fu he ho hu', 'は ひ ふ へ ほ ふ');
  row('ba bi bu be bo', 'ば び ぶ べ ぼ');
  row('pa pi pu pe po', 'ぱ ぴ ぷ ぺ ぽ');
  row('ma mi mu me mo', 'ま み む め も');
  row('ya yu yo ye', 'や ゆ よ いぇ');
  row('ra ri ru re ro', 'ら り る れ ろ');
  row('wa wo wi we', 'わ を うぃ うぇ');

  const small = { a: 'ゃ', i: 'ぃ', u: 'ゅ', e: 'ぇ', o: 'ょ' };
  const contracted = {
    ky: 'き', gy: 'ぎ', sy: 'し', sh: 'し', zy: 'じ', jy: 'じ',
    ty: 'ち', cy: 'ち', ch: 'ち', dy: 'ぢ', ny: 'に', hy: 'ひ',
    by: 'び', py: 'ぴ', my: 'み', ry: 'り', fy: 'ふ', vy: 'ゔ',
    th: 'て', dh: 'で'
  };
  Object.entries(contracted).forEach(([prefix, base]) => {
    Object.entries(small).forEach(([vowel, ending]) => { kana[prefix + vowel] = base + ending; });
  });
  // Restore the ordinary syllables after the contracted combinations above.
  row('shi chi ji ja ju jo je', 'し ち じ じゃ じゅ じょ じぇ');
  row('fa fi fu fe fo', 'ふぁ ふぃ ふ ふぇ ふぉ');
  row('va vi vu ve vo', 'ゔぁ ゔぃ ゔ ゔぇ ゔぉ');
  row('tsa tsi tse tso twu dwu', 'つぁ つぃ つぇ つぉ とぅ どぅ');
  row('wha whi whu whe who', 'うぁ うぃ う うぇ うぉ');
  ['x', 'l'].forEach(prefix => {
    row('a i u e o ya yu yo tsu tu wa ka ke'.split(' ').map(key => prefix + key).join(' '),
      'ぁ ぃ ぅ ぇ ぉ ゃ ゅ ょ っ っ ゎ ゕ ゖ');
  });

  const prefixes = new Set();
  const maxLength = Math.max(...Object.keys(kana).map(key => key.length));
  Object.keys(kana).forEach(key => {
    for (let length = 1; length < key.length; length++) prefixes.add(key.slice(0, length));
  });
  const consonant = /^[bcdfghjklmpqrstvwxyz]$/;
  function isJapaneseOrSeparator(character) {
    const code = character.codePointAt(0);
    return /[\s0-9０-９!?.,]/u.test(character) ||
      (code >= 0x3000 && code <= 0x30ff) ||
      (code >= 0x31f0 && code <= 0x31ff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff61 && code <= 0xff9f) ||
      (code >= 0x20000 && code <= 0x2fa1f) || '！？'.includes(character);
  }

  /**
   * Convert a complete source value on each keystroke. Japanese is left intact.
   * text includes unconverted characters, so input is never silently discarded.
   * pending is an unfinished Latin suffix; invalid collects unsupported input.
   * Both remain in text. The caller should request completion/correction before
   * grading if either is nonempty. Only final:true resolves a trailing n to ん.
   */
  function convert(source, options = {}) {
    const input = String(source == null ? '' : source)
      .replace(/[Ａ-Ｚａ-ｚ]/g, character => String.fromCharCode(character.charCodeAt(0) - 0xfee0))
      .replace(/＇/g, "'").replace(/－/g, '-');
    // Restrict case folding to Latin ASCII: some unrelated Unicode characters
    // expand when lowercased, which would change indices or hide invalid input.
    const lower = input.replace(/[A-Z]/g, character => character.toLowerCase());
    let text = '', pending = '', invalid = '';
    for (let index = 0; index < input.length;) {
      const character = String.fromCodePoint(input.codePointAt(index));
      const letter = lower[index];
      const next = lower[index + 1];
      if (letter === '-') {
        text += 'ー'; index++; continue;
      }
      if (letter === 'n') {
        if (next === "'") {
          text += 'ん'; index += 2; continue;
        }
        if (next === 'n') {
          // nna/nnya keep the second n as the next syllable's onset; nn alone
          // explicitly commits ん, as on a Japanese keyboard.
          text += 'ん'; index += /[aiueoy]/.test(lower[index + 2] || '') ? 1 : 2; continue;
        }
        if (!next) {
          if (options.final) text += 'ん';
          else { text += character; pending += character; }
          index++; continue;
        }
        if (!/[aiueoy]/.test(next)) {
          text += 'ん'; index++; continue;
        }
      }
      if ((consonant.test(letter) && letter === next && prefixes.has(letter)) ||
          (letter === 't' && lower.slice(index + 1, index + 3) === 'ch')) {
        text += 'っ'; index++; continue;
      }
      let found = false;
      for (let length = Math.min(maxLength, input.length - index); length > 0; length--) {
        const key = lower.slice(index, index + length);
        if (kana[key]) {
          text += kana[key]; index += length; found = true; break;
        }
      }
      if (found) continue;
      if (prefixes.has(lower.slice(index))) {
        pending += input.slice(index); text += input.slice(index); break;
      }
      text += character;
      if (!isJapaneseOrSeparator(character)) invalid += character;
      index += character.length;
    }
    return { text, pending, invalid };
  }
  return Object.freeze({ convert });
});
