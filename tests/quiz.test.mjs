import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../js/quiz.js';

const {
  SIZES, labelOf, parseAnswer, nextQuestion, sampleQuestions, grade, parseRoute,
} = globalThis.Hyakuhyaku;

test('範囲は九九、2020〜9090、百百の10種類', () => {
  assert.deepEqual(SIZES.map(labelOf), [
    '九九', '2020', '3030', '4040', '5050', '6060', '7070', '8080', '9090', '百百',
  ]);
});

test('練習は 1×1 から size×size まで順に全問を通る', () => {
  for (const size of SIZES) {
    let question = { a: 1, b: 1 };
    let count = 0;
    while (question) {
      assert.deepEqual(question, { a: Math.floor(count / size) + 1, b: (count % size) + 1 });
      count += 1;
      question = nextQuestion(size, question);
    }
    assert.equal(count, size * size);
  }
});

test('1×100 の次は 2×1', () => {
  assert.deepEqual(nextQuestion(100, { a: 1, b: 100 }), { a: 2, b: 1 });
});

test('試験は範囲内から重複なしで size 問', () => {
  for (const size of SIZES) {
    const questions = sampleQuestions(size);
    assert.equal(questions.length, size);
    assert.equal(new Set(questions.map(({ a, b }) => `${a}x${b}`)).size, size);
    for (const { a, b } of questions) {
      assert.ok(a >= 1 && a <= size && b >= 1 && b <= size);
    }
  }
});

test('答えは半角・全角の数字だけを受け付ける', () => {
  assert.equal(parseAnswer('91'), 91);
  assert.equal(parseAnswer(' ９１ '), 91);
  for (const text of ['', ' ', '-1', '9.1', '1e2', '九', '9 1']) assert.equal(parseAnswer(text), null);
});

test('100%のときだけ合格', () => {
  assert.deepEqual(grade(9, 9), { percent: 100, passed: true });
  assert.deepEqual(grade(8, 9), { percent: 88.9, passed: false });
  assert.deepEqual(grade(99, 100), { percent: 99, passed: false });
  assert.deepEqual(grade(0, 20), { percent: 0, passed: false });
});

test('URL から画面を決め、範囲外の指定は受け付けない', () => {
  assert.deepEqual(parseRoute(''), { screen: 'top' });
  assert.deepEqual(parseRoute('#/'), { screen: 'top' });
  assert.deepEqual(parseRoute('#/test'), { screen: 'range', mode: 'test' });
  assert.deepEqual(parseRoute('#/test/20'), { screen: 'play', mode: 'test', size: 20 });
  assert.deepEqual(parseRoute('#/practice/20'), { screen: 'row', mode: 'practice', size: 20 });
  assert.deepEqual(parseRoute('#/practice/20/13'), {
    screen: 'play', mode: 'practice', size: 20, row: 13,
  });
  for (const hash of ['#/x', '#/practice/10', '#/practice/20/0', '#/practice/20/21', '#/practice/20/a', '#/test/20/1']) {
    assert.equal(parseRoute(hash), null, hash);
  }
});
