// 画面の切り替えと入力の処理。
(() => {
  'use strict';

  const {
    SIZES, SECRETS, TEST_COUNT, labelOf, parseAnswer, nextQuestion, testRange, sampleQuestions,
    randomQuestion, grade, parseRoute,
  } = globalThis.Hyakuhyaku;

  const MODE_NAMES = { practice: '練習', test: '試験' };
  const $ = (id) => document.getElementById(id);
  const screens = document.querySelectorAll('.screen');
  const answerInput = $('answer');
  const rowInput = $('row-input');

  let session = null; // プレイ中の状態
  let rowSize = 0; // 段の入力画面で選択中の範囲

  function show(id, where = '') {
    for (const screen of screens) screen.hidden = screen.id !== id;
    const isTyping = id === 'row' || id === 'play';
    document.body.classList.toggle('typing', isTyping);
    document.body.dataset.screen = id;
    $('keypad').hidden = !isTyping;
    if (isTyping) setKeypadTarget(id === 'row' ? rowInput : answerInput);
    $('bar').hidden = id === 'top';
    $('where').textContent = where;
    document.title = where ? `${where} | 百百` : '百百';
    window.scrollTo(0, 0);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  // ---- 画面内の数字キー ----
  // タッチ端末では inputmode="none" で端末のキーボードを出さず、このキーだけで入力する。
  // 外付けキーボードからの入力はそのまま使える。

  const MAX_DIGITS = 5; // 100×100 = 10000
  const touchQuery = window.matchMedia('(pointer: coarse)');
  let keypadInput = answerInput;

  function applyTouch() {
    document.documentElement.classList.toggle('touch', touchQuery.matches);
    const inputMode = touchQuery.matches ? 'none' : 'numeric';
    answerInput.inputMode = inputMode;
    rowInput.inputMode = inputMode;
  }

  function setKeypadTarget(input) {
    keypadInput = input;
    $('keypad-submit').setAttribute('form', input.form.id);
    $('keypad-submit').textContent = input.form.querySelector('button').textContent;
  }

  function pressKey(key) {
    const { selectionStart: start, selectionEnd: end, value } = keypadInput;
    if (key === 'delete') {
      keypadInput.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
    } else if (value.length - (end - start) < MAX_DIGITS) {
      keypadInput.setRangeText(key, start, end, 'end');
    }
  }

  // 速く連打しても取りこぼさないよう、指が触れた時点で入力する
  $('keypad').addEventListener('pointerdown', (event) => {
    const { key } = event.target.dataset;
    if (key && event.button === 0) pressKey(key);
  });
  // 指やマウスによらない操作（読み上げ機能、キーボード）は click だけが届く
  $('keypad').addEventListener('click', (event) => {
    const { key } = event.target.dataset;
    if (key && event.detail === 0) pressKey(key);
  });
  // 入力欄からフォーカスを移さない
  $('keypad').addEventListener('mousedown', (event) => event.preventDefault());

  touchQuery.addEventListener('change', applyTouch);
  applyTouch();

  // ---- 範囲選び ----

  function showRange(mode) {
    const isTest = mode === 'test';
    show('range', isTest ? `試験（全${TEST_COUNT}問）` : MODE_NAMES[mode]);
    $('range-title').textContent = `${MODE_NAMES[mode]}する範囲を選んでください`;
    $('tiles').replaceChildren(...SIZES.map((size) => {
      const link = element('a');
      link.href = `#/${mode}/${size}`;
      const board = element('div', undefined, 'board');
      board.append(element('i'));
      // 方眼は縦が1つ目の数、横が2つ目の数
      const whole = { min: 1, max: size };
      const { a, b } = isTest ? testRange(size) : { a: whole, b: whole };
      board.style.setProperty('--w', (b.max - b.min + 1) / 100);
      board.style.setProperty('--h', (a.max - a.min + 1) / 100);
      board.style.setProperty('--x', `${b.min - 1}%`);
      board.style.setProperty('--y', `${a.min - 1}%`);
      const text = element('div');
      text.append(element('b', labelOf(size)));
      if (isTest) text.append(element('small', `${a.min}〜${a.max} ×`), element('small', `${b.min}〜${b.max}`));
      else text.append(element('small', `${size}×${size}まで`));
      link.append(board, text);
      return link;
    }));
    $('range-title').focus();
  }

  // ---- 段の入力 ----

  function showRow(size) {
    rowSize = size;
    show('row', `${labelOf(size)}の練習`);
    $('row-label').textContent = `1〜${size}の数字を入力`;
    $('row-error').textContent = '';
    rowInput.value = '1';
    rowInput.focus();
    rowInput.select();
  }

  $('row-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const row = parseAnswer(rowInput.value);
    if (row === null || row < 1 || row > rowSize) {
      $('row-error').textContent = `1〜${rowSize}の数字を入力してください。`;
      rowInput.focus();
      rowInput.select();
      return;
    }
    location.hash = `#/practice/${rowSize}/${row}`;
  });

  // ---- プレイ ----

  function startPlay({ mode, size, row, side }) {
    const isTest = mode === 'test';
    if (isTest) session = { mode, size, questions: sampleQuestions(testRange(size)), answers: [] };
    else if (mode === 'secret') session = { mode, side, question: randomQuestion(SECRETS[side]) };
    else session = { mode, size, row, question: { a: row, b: 1 } };

    show('play', sessionTitle());
    $('board-figure').hidden = mode !== 'practice';
    $('marks').hidden = !isTest;
    $('feedback').textContent = '';
    if (isTest) {
      $('marks').replaceChildren(...session.questions.map(() => element('i')));
    } else if (mode === 'practice') {
      // 30以上はマスが細かすぎるので10マスごとに線を引く
      $('board').style.setProperty('--cell', `${(size <= 20 ? 1 : 10) * 100 / size}%`);
    }
    showQuestion();
  }

  function sessionTitle() {
    return session.mode === 'secret' ? '隠し問題' : `${labelOf(session.size)}の${MODE_NAMES[session.mode]}`;
  }

  function currentQuestion() {
    return session.mode === 'test' ? session.questions[session.answers.length] : session.question;
  }

  function showQuestion() {
    const { a, b } = currentQuestion();
    $('question').textContent = `${a} × ${b}`;
    if (session.mode === 'test') {
      const index = session.answers.length;
      $('progress').textContent = `${index + 1}問目 / 全${TEST_COUNT}問`;
      $('marks').children[index].className = 'now';
    } else if (session.mode === 'secret') {
      const { min, max } = SECRETS[session.side];
      $('progress').textContent = `${min}×${min}から${max}×${max}までの1問`;
    } else {
      $('progress').textContent = `${a}の段 ${b} / ${session.size}`;
      $('board').style.setProperty('--w', b / session.size);
      $('board').style.setProperty('--h', a / session.size);
      $('board-caption').textContent = `色のついた広さが ${a} × ${b}`;
    }
    clearAnswer();
  }

  function clearAnswer() {
    answerInput.value = '';
    answerInput.focus();
  }

  function showFeedback(isCorrect, detail) {
    const message = element('span', undefined, isCorrect ? 'ok' : 'ng');
    message.append(element('b', isCorrect ? '正解' : '不正解'), detail);
    $('feedback').replaceChildren(message);
  }

  $('answer-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const given = parseAnswer(answerInput.value);
    if (given === null) {
      // 打ち間違いを不正解として数えない
      $('feedback').textContent = '答えを数字で入力してください。';
      answerInput.focus();
      answerInput.select();
      return;
    }
    if (session.mode === 'test') answerTest(given);
    else if (session.mode === 'secret') showSecretResult(given);
    else answerPractice(given);
  });

  function answerPractice(given) {
    const { a, b } = session.question;
    if (given !== a * b) {
      showFeedback(false, `${a} × ${b} は ${given} ではありません。`);
      clearAnswer();
      return;
    }
    showFeedback(true, `${a} × ${b} = ${given}`);
    session.question = nextQuestion(session.size, session.question);
    if (session.question) showQuestion();
    else showPracticeResult();
  }

  function answerTest(given) {
    const { a, b } = currentQuestion();
    const isCorrect = given === a * b;
    $('marks').children[session.answers.length].className = isCorrect ? 'ok' : 'ng';
    session.answers.push(given);
    showFeedback(isCorrect, isCorrect
      ? `${a} × ${b} = ${given}`
      : `${a} × ${b} = ${a * b}（あなたの答え ${given}）`);
    if (session.answers.length < TEST_COUNT) showQuestion();
    else showTestResult();
  }

  // 答えるボタンを押してもスマホのキーボードが閉じないよう、入力欄からフォーカスを移さない
  $('answer-form').querySelector('button').addEventListener('mousedown', (event) => {
    event.preventDefault();
  });

  // ---- 結果 ----

  function showResult({ title, score = '', passed = false, detail, other, misses = [], again = 'もう一度' }) {
    show('result', sessionTitle());
    $('again').textContent = again;
    $('result-title').textContent = title;
    $('result-score').hidden = !score;
    $('result-score').textContent = score;
    $('result-score').classList.toggle('passed', passed);
    $('result-detail').textContent = detail;
    $('other').textContent = other.text;
    $('other').href = other.href;
    $('misses').hidden = misses.length === 0;
    $('miss-rows').replaceChildren(...misses.map((cells) => {
      const row = element('tr');
      row.append(...cells.map((cell) => element('td', cell)));
      return row;
    }));
    $('result-title').focus();
  }

  function showPracticeResult() {
    const { size, row } = session;
    showResult({
      title: '練習が終わりました',
      detail: `${row}の段から${size}の段まで、すべて正解しました。`,
      other: { text: `${labelOf(size)}の試験を受ける`, href: `#/test/${size}` },
    });
  }

  function showTestResult() {
    const { size, questions, answers } = session;
    const misses = questions
      .map(({ a, b }, i) => [`${a} × ${b}`, a * b, answers[i]])
      .filter(([, expected, given]) => expected !== given);
    const correct = TEST_COUNT - misses.length;
    const { percent, passed } = grade(correct, TEST_COUNT);
    showResult({
      title: passed ? '合格' : '不合格',
      score: `${percent}%`,
      passed,
      detail: `${TEST_COUNT}問中${correct}問正解。${passed ? '' : '100%で合格です。'}`,
      other: { text: `${labelOf(size)}を練習する`, href: `#/practice/${size}` },
      misses,
    });
  }

  function showSecretResult(given) {
    const { a, b } = session.question;
    const isCorrect = given === a * b;
    showResult({
      title: isCorrect ? '正解' : '不正解',
      detail: `${a} × ${b} = ${a * b}${isCorrect ? '' : `\nあなたの答え ${given}`}`,
      other: { text: 'トップへ戻る', href: '#/' },
      again: 'もう一問',
    });
    // スマホ用の配置（style.css）を当てるための印
    document.body.dataset.screen = 'secret-result';
    document.body.dataset.outcome = isCorrect ? 'ok' : 'ng';
  }

  $('again').addEventListener('click', () => startPlay(session));

  // ---- 隠し要素 ----
  // 見た目では押せるとわからないようにしておく

  document.querySelector('.title').addEventListener('click', (event) => {
    const { side } = event.target.dataset;
    if (side) location.hash = `#/secret/${side}`;
  });

  // ---- 画面遷移 ----

  function route() {
    const target = parseRoute(location.hash);
    if (!target) location.replace('#/');
    else if (target.screen === 'range') showRange(target.mode);
    else if (target.screen === 'row') showRow(target.size);
    else if (target.screen === 'play') startPlay(target);
    else show('top');
  }

  window.addEventListener('hashchange', route);
  route();
})();
