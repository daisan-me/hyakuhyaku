// 出題と採点のロジック。画面には触れない。
// index.html をダブルクリックで開いても動くよう、ES モジュールではなく通常のスクリプトにしている。
(() => {
  'use strict';

  const SIZES = [9, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  const TEST_COUNT = 10; // 試験の問題数

  // 隠し要素：タイトルの左右の「百」を押したときの出題範囲
  const SECRETS = {
    left: { min: 11, max: 25 },
    right: { min: 25, max: 99 },
  };

  function labelOf(size) {
    if (size === 9) return '九九';
    if (size === 100) return '百百';
    return `${size}${size}`;
  }

  // 全角数字も受け付ける。数字として読めなければ null。
  function parseAnswer(text) {
    const normalized = text.normalize('NFKC').trim();
    return /^\d{1,9}$/.test(normalized) ? Number(normalized) : null;
  }

  // a×b の次の問題。最後（size×size）まで終わったら null。
  function nextQuestion(size, { a, b }) {
    if (b < size) return { a, b: b + 1 };
    if (a < size) return { a: a + 1, b: 1 };
    return null;
  }

  // 試験の範囲。九九は 1〜9、2020 は 11〜20、…、百百は 91〜100。
  function testRange(size) {
    return { min: size === 9 ? 1 : size - 9, max: size };
  }

  // a と b がどちらも min〜max の問題から、重複なしで TEST_COUNT 問を選ぶ。
  function sampleQuestions({ min, max }, random = Math.random) {
    const width = max - min + 1;
    const picked = new Set();
    while (picked.size < TEST_COUNT) picked.add(Math.floor(random() * width * width));
    return Array.from(picked, (n) => ({ a: min + Math.floor(n / width), b: min + (n % width) }));
  }

  // a と b をそれぞれ min〜max から選ぶ。
  function randomQuestion({ min, max }, random = Math.random) {
    const pick = () => min + Math.floor(random() * (max - min + 1));
    return { a: pick(), b: pick() };
  }

  // 正答率は小数第1位まで。合否は丸めた値ではなく正解数で決める。
  function grade(correct, total) {
    return {
      percent: Math.round((correct / total) * 1000) / 10,
      passed: correct === total,
    };
  }

  // URL の # 以降を画面の指定に変換する。不正な指定は null。
  // #/practice, #/practice/20, #/practice/20/13, #/test, #/test/20, #/secret/left, #/secret/right
  function parseRoute(hash) {
    const parts = hash.replace(/^#?\/?/, '').split('/');
    if (parts.length === 1 && parts[0] === '') return { screen: 'top' };

    const [mode, sizeText, rowText] = parts;
    if (mode === 'secret') {
      const isKnown = parts.length === 2 && Object.hasOwn(SECRETS, sizeText);
      return isKnown ? { screen: 'play', mode, side: sizeText } : null;
    }
    if (mode !== 'practice' && mode !== 'test') return null;
    if (parts.length === 1) return { screen: 'range', mode };

    const size = Number(sizeText);
    if (!SIZES.includes(size)) return null;
    if (parts.length === 2) return { screen: mode === 'test' ? 'play' : 'row', mode, size };

    const row = parseAnswer(rowText);
    if (mode !== 'practice' || parts.length > 3 || row === null || row < 1 || row > size) return null;
    return { screen: 'play', mode, size, row };
  }

  globalThis.Hyakuhyaku = {
    SIZES, SECRETS, TEST_COUNT, labelOf, parseAnswer, nextQuestion, testRange, sampleQuestions,
    randomQuestion, grade, parseRoute,
  };
})();
