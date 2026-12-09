/**
 * Calc — Interactive UI Controller
 * Connects the precision MathEngine to the responsive Standard/Scientific interface,
 * with live preview, memory registers, persistent history, theme & keyboard support.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'calc_theme_v1',
    mode: 'calc_mode_v1',
    angle: 'calc_angle_v1',
    memory: 'calc_memory_v1',
    history: 'calc_history_v1',
  };

  const MAX_HISTORY = 40;
  const ANGLE_MODES = ['DEG', 'RAD', 'GRAD'];
  const ANGLE_LABELS = {
    DEG: 'Degrees',
    RAD: 'Radians',
    GRAD: 'Gradians',
  };

  // Multi-character tokens removed as a single unit on Backspace
  const ATOMIC_TOKENS = [
    'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹(',
    'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(',
    'sinh(', 'cosh(', 'tanh(',
    'sin(', 'cos(', 'tan(',
    'log₂(', 'log(', 'ln(', 'abs(',
    '10^(', '2^(', 'e^(',
    '√(', '∛(',
    ' mod ', ' ʸ√ ',
    'Ans',
  ];

  // Shiftable scientific key definitions
  const SHIFTABLE_KEYS = {
    sin: {
      base:     { html: 'sin',                action: 'insert', value: 'sin(' },
      shift:    { html: 'sin<sup>-1</sup>',   action: 'insert', value: 'sin⁻¹(' },
      hyp:      { html: 'sinh',               action: 'insert', value: 'sinh(' },
      shiftHyp: { html: 'sinh<sup>-1</sup>',  action: 'insert', value: 'sinh⁻¹(' },
    },
    cos: {
      base:     { html: 'cos',                action: 'insert', value: 'cos(' },
      shift:    { html: 'cos<sup>-1</sup>',   action: 'insert', value: 'cos⁻¹(' },
      hyp:      { html: 'cosh',               action: 'insert', value: 'cosh(' },
      shiftHyp: { html: 'cosh<sup>-1</sup>',  action: 'insert', value: 'cosh⁻¹(' },
    },
    tan: {
      base:     { html: 'tan',                action: 'insert', value: 'tan(' },
      shift:    { html: 'tan<sup>-1</sup>',   action: 'insert', value: 'tan⁻¹(' },
      hyp:      { html: 'tanh',               action: 'insert', value: 'tanh(' },
      shiftHyp: { html: 'tanh<sup>-1</sup>',  action: 'insert', value: 'tanh⁻¹(' },
    },
    ln: {
      base:  { html: 'ln',            action: 'insert', value: 'ln(' },
      shift: { html: 'e<sup>x</sup>', action: 'insert', value: 'e^(' },
    },
    sq: {
      base:  { html: 'x<sup>2</sup>', action: 'postfix', value: '^2' },
      shift: { html: 'x<sup>3</sup>', action: 'postfix', value: '^3' },
    },
    pow: {
      base:  { html: 'x<sup>y</sup>',  action: 'operator', value: '^' },
      shift: { html: '<sup>y</sup>&radic;x', action: 'operator', value: ' ʸ√ ' },
    },
    sqrt: {
      base:  { html: '&radic;x',          action: 'insert', value: '√(' },
      shift: { html: '<sup>3</sup>&radic;x', action: 'insert', value: '∛(' },
    },
    log: {
      base:  { html: 'log',            action: 'insert', value: 'log(' },
      shift: { html: '10<sup>x</sup>', action: 'insert', value: '10^(' },
    },
    inv: {
      base:  { html: '1/x', action: 'reciprocal' },
      shift: { html: '|x|', action: 'insert', value: 'abs(' },
    },
    fact: {
      base:  { html: 'n!',            action: 'postfix', value: '!' },
      shift: { html: 'log<sub>2</sub>', action: 'insert', value: 'log₂(' },
    },
    pi: {
      base:  { html: '&pi;', action: 'constant', value: 'π' },
      shift: { html: 'Rand', action: 'rand' },
    },
    euler: {
      base:  { html: 'e',             action: 'constant', value: 'e' },
      shift: { html: '2<sup>x</sup>', action: 'insert', value: '2^(' },
    },
  };

  // Application State
  const state = {
    expression: '',
    prevExpression: '',
    lastResult: 0,
    lastResultRaw: '0',
    justEvaluated: false,
    hasError: false,
    errorMessage: '',
    angleMode: 'DEG',
    mode: 'scientific',
    shift: false,
    hyp: false,
    memory: 0,
    hasMemory: false,
    history: [],
    historyOpen: false,
  };

  // DOM References
  const el = {
    appStage: document.getElementById('appStage'),
    calculator: document.getElementById('calculator'),
    modeStandardBtn: document.getElementById('modeStandardBtn'),
    modeScientificBtn: document.getElementById('modeScientificBtn'),
    historyToggleBtn: document.getElementById('historyToggleBtn'),
    historyBadge: document.getElementById('historyBadge'),
    shortcutsBtn: document.getElementById('shortcutsBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    angleStatusBtn: document.getElementById('angleStatusBtn'),
    angleKeyBtn: document.getElementById('angleKeyBtn'),
    memoryStatusBtn: document.getElementById('memoryStatusBtn'),
    memoryStatusVal: document.getElementById('memoryStatusVal'),
    copyResultBtn: document.getElementById('copyResultBtn'),
    copyLabel: document.getElementById('copyLabel'),

    displayExpression: document.getElementById('displayExpression'),
    displayMain: document.getElementById('displayMain'),
    displayPreview: document.getElementById('displayPreview'),
    clearBtn: document.getElementById('clearBtn'),

    shiftBtn: document.getElementById('shiftBtn'),
    hypBtn: document.getElementById('hypBtn'),
    keypadLayout: document.getElementById('keypadLayout'),
    memoryBar: document.querySelector('.memory-bar'),
    memClearBtn: document.querySelector('[data-action="mc"]'),
    memRecallBtn: document.querySelector('[data-action="mr"]'),

    historyPanel: document.getElementById('historyPanel'),
    historyScrim: document.getElementById('historyScrim'),
    historyList: document.getElementById('historyList'),
    historyEmpty: document.getElementById('historyEmpty'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    closeHistoryBtn: document.getElementById('closeHistoryBtn'),

    shortcutsModal: document.getElementById('shortcutsModal'),
    closeShortcutsBtn: document.getElementById('closeShortcutsBtn'),
  };

  let copyTimeoutId = null;

  /* ========================================================================
     Storage Helpers
     ======================================================================== */
  function readStorage(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage quota / privacy mode errors
    }
  }

  function loadPreferences() {
    // Theme
    const savedTheme = readStorage(STORAGE_KEYS.theme, null);
    if (savedTheme === 'dark' || savedTheme === 'light') {
      applyTheme(savedTheme, false);
    } else {
      const prefersDark =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light', false);
    }

    // Mode
    const savedMode = readStorage(STORAGE_KEYS.mode, 'scientific');
    setMode(savedMode === 'standard' ? 'standard' : 'scientific', false);

    // Angle mode
    const savedAngle = readStorage(STORAGE_KEYS.angle, 'DEG');
    if (ANGLE_MODES.includes(savedAngle)) {
      state.angleMode = savedAngle;
    }

    // Memory
    const savedMem = Number(readStorage(STORAGE_KEYS.memory, '0'));
    if (Number.isFinite(savedMem) && savedMem !== 0) {
      state.memory = savedMem;
      state.hasMemory = true;
    }

    // History
    try {
      const savedHistory = JSON.parse(readStorage(STORAGE_KEYS.history, '[]'));
      if (Array.isArray(savedHistory)) {
        state.history = savedHistory.slice(0, MAX_HISTORY);
      }
    } catch (_) {
      state.history = [];
    }
  }

  /* ========================================================================
     Theme, Mode, Angle & Shift UI Updates
     ======================================================================== */
  function applyTheme(theme, persist = true) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) writeStorage(STORAGE_KEYS.theme, theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  function setMode(mode, persist = true) {
    state.mode = mode;
    el.calculator.setAttribute('data-mode', mode);
    const isStd = mode === 'standard';
    el.modeStandardBtn.classList.toggle('is-active', isStd);
    el.modeStandardBtn.setAttribute('aria-selected', String(isStd));
    el.modeScientificBtn.classList.toggle('is-active', !isStd);
    el.modeScientificBtn.setAttribute('aria-selected', String(!isStd));
    if (persist) writeStorage(STORAGE_KEYS.mode, mode);
  }

  function cycleAngleMode() {
    const idx = ANGLE_MODES.indexOf(state.angleMode);
    state.angleMode = ANGLE_MODES[(idx + 1) % ANGLE_MODES.length];
    writeStorage(STORAGE_KEYS.angle, state.angleMode);
    updateAngleUI();
    renderDisplay();
  }

  function updateAngleUI() {
    el.angleStatusBtn.textContent = state.angleMode;
    el.angleStatusBtn.setAttribute('aria-label', `Angle unit: ${ANGLE_LABELS[state.angleMode]}`);
    el.angleKeyBtn.textContent = state.angleMode;
  }

  function getShiftableConfig(keyId) {
    const def = SHIFTABLE_KEYS[keyId];
    if (!def) return null;
    if (state.shift && state.hyp && def.shiftHyp) return def.shiftHyp;
    if (state.hyp && def.hyp) return def.hyp;
    if (state.shift && def.shift) return def.shift;
    return def.base;
  }

  function updateShiftableKeys() {
    el.shiftBtn.setAttribute('aria-pressed', String(state.shift));
    el.hypBtn.setAttribute('aria-pressed', String(state.hyp));

    const buttons = document.querySelectorAll('[data-shiftable]');
    buttons.forEach((btn) => {
      const id = btn.getAttribute('data-shiftable');
      const cfg = getShiftableConfig(id);
      if (!cfg) return;
      btn.innerHTML = cfg.html;
      const isAlt =
        (state.shift && Boolean(SHIFTABLE_KEYS[id].shift)) ||
        (state.hyp && Boolean(SHIFTABLE_KEYS[id].hyp));
      btn.classList.toggle('is-shifted', isAlt);
    });
  }

  function updateMemoryUI() {
    el.memClearBtn.disabled = !state.hasMemory;
    el.memRecallBtn.disabled = !state.hasMemory;
    el.memoryStatusBtn.hidden = !state.hasMemory;
    if (state.hasMemory) {
      const formatted = MathEngine.formatResult(state.memory);
      el.memoryStatusVal.textContent = formatted;
      el.memoryStatusBtn.title = `Stored memory: ${formatted} (click to recall)`;
    }
  }

  /* ========================================================================
     Display Rendering & Auto-Scaling
     ======================================================================== */
  function formatExpressionForDisplay(expr) {
    if (!expr) return '0';
    // Add clean thin spacing around binary +, −, ×, ÷ while preserving unary signs & scientific e-
    return expr.replace(/([×÷+])/g, ' $1 ').replace(/\s{2,}/g, ' ').trim();
  }

  function computeLivePreview() {
    if (state.hasError || state.justEvaluated || !state.expression) return '';
    // Skip preview if expression is just a single plain number (no operator/function)
    if (/^-?\d*\.?\d+$/.test(state.expression.trim())) return '';

    try {
      const val = MathEngine.evaluate(state.expression, {
        angleMode: state.angleMode,
        ans: state.lastResult,
      });
      return `= ${MathEngine.formatResult(val)}`;
    } catch (_) {
      return '';
    }
  }

  function renderDisplay(animatePop = false) {
    // Top expression line
    el.displayExpression.textContent = state.prevExpression;

    // Main readout
    let mainText = '0';
    if (state.hasError) {
      mainText = state.errorMessage || 'Error';
    } else if (state.expression) {
      mainText = state.justEvaluated
        ? MathEngine.formatResult(state.lastResult)
        : formatExpressionForDisplay(state.expression);
    }

    el.displayMain.textContent = mainText;
    el.displayMain.classList.toggle('is-error', state.hasError);

    // Auto-scale font size based on length
    el.displayMain.classList.remove('is-medium', 'is-small', 'is-xs');
    if (!state.hasError) {
      const len = mainText.length;
      if (len > 22) el.displayMain.classList.add('is-xs');
      else if (len > 16) el.displayMain.classList.add('is-small');
      else if (len > 11) el.displayMain.classList.add('is-medium');
    }

    if (animatePop) {
      el.displayMain.classList.remove('pop');
      // Force reflow so animation replays cleanly
      void el.displayMain.offsetWidth;
      el.displayMain.classList.add('pop');
    }

    // Auto-scroll readout to latest typed character
    el.displayMain.parentElement.scrollLeft = el.displayMain.parentElement.scrollWidth;
    el.displayExpression.parentElement.scrollLeft = el.displayExpression.parentElement.scrollWidth;

    // Live preview
    el.displayPreview.textContent = computeLivePreview();

    // Update AC vs C label
    el.clearBtn.textContent = state.expression || state.hasError ? 'C' : 'AC';
  }

  /* ========================================================================
     Calculator Input Logic
     ======================================================================== */
  function clearErrorIfNeeded() {
    if (state.hasError) {
      state.hasError = false;
      state.errorMessage = '';
      state.expression = '';
      state.prevExpression = '';
      state.justEvaluated = false;
    }
  }

  function isBinaryOpChar(ch) {
    return ['+', '−', '×', '÷', '^'].includes(ch);
  }

  function getCurrentNumberSegment() {
    const match = state.expression.match(/(\d*\.?\d+(?:e[+-]?\d*)?|\d*\.)$/);
    return match ? match[0] : '';
  }

  function insertDigitOrDot(token) {
    clearErrorIfNeeded();

    if (state.justEvaluated) {
      state.prevExpression = `Ans = ${MathEngine.formatResult(state.lastResult)}`;
      state.expression = '';
      state.justEvaluated = false;
    }

    if (token === '.') {
      const seg = getCurrentNumberSegment();
      if (seg.includes('.') || seg.includes('e')) return;
      if (!seg) {
        state.expression += '0.';
      } else {
        state.expression += '.';
      }
      renderDisplay();
      return;
    }

    // Prevent redundant leading zeros like 00
    if (state.expression === '0') {
      state.expression = token;
    } else {
      state.expression += token;
    }
    renderDisplay();
  }

  function insertOperator(op) {
    clearErrorIfNeeded();

    if (state.justEvaluated) {
      state.expression = state.lastResultRaw;
      state.prevExpression = '';
      state.justEvaluated = false;
    }

    if (!state.expression) {
      if (op === '−') {
        state.expression = '−';
        renderDisplay();
      } else {
        state.expression = '0' + op;
        renderDisplay();
      }
      return;
    }

    // Allow unary minus after (, ×, ÷, ^, mod, yroot
    const trimmed = state.expression.trimEnd();
    const lastChar = trimmed.slice(-1);

    if (op === '−' && (lastChar === '(' || lastChar === '×' || lastChar === '÷' || lastChar === '^')) {
      state.expression += '−';
      renderDisplay();
      return;
    }

    // Replace trailing binary operator cleanly
    if (state.expression.endsWith(' mod ')) {
      state.expression = state.expression.slice(0, -5) + op;
    } else if (state.expression.endsWith(' ʸ√ ')) {
      state.expression = state.expression.slice(0, -4) + op;
    } else if (isBinaryOpChar(lastChar)) {
      // Don't overwrite a lone leading minus with × or ÷
      if (trimmed.length === 1 && lastChar === '−') return;
      state.expression = trimmed.slice(0, -1) + op;
    } else {
      state.expression += op;
    }

    renderDisplay();
  }

  function insertPostfix(token) {
    clearErrorIfNeeded();

    if (state.justEvaluated) {
      state.expression = state.lastResultRaw;
      state.prevExpression = '';
      state.justEvaluated = false;
    }

    if (!state.expression) {
      state.expression = '0' + token;
    } else {
      const last = state.expression.trimEnd().slice(-1);
      if (isBinaryOpChar(last) || last === '(') return;
      state.expression += token;
    }
    renderDisplay();
  }

  function insertPrefixOrConstant(token) {
    clearErrorIfNeeded();

    if (state.justEvaluated) {
      state.prevExpression = `Ans = ${MathEngine.formatResult(state.lastResult)}`;
      state.expression = '';
      state.justEvaluated = false;
    }

    if (state.expression === '0') {
      state.expression = token;
    } else {
      state.expression += token;
    }

    // Auto-release 2nd shift after selecting a shifted function for smooth flow
    if (state.shift) {
      state.shift = false;
      updateShiftableKeys();
    }

    renderDisplay();
  }

  function insertParen(paren) {
    clearErrorIfNeeded();

    if (paren === '(') {
      if (state.justEvaluated) {
        state.prevExpression = `Ans = ${MathEngine.formatResult(state.lastResult)}`;
        state.expression = '(';
        state.justEvaluated = false;
      } else if (state.expression === '0') {
        state.expression = '(';
      } else {
        state.expression += '(';
      }
      renderDisplay();
      return;
    }

    // Closing paren only if there is an unclosed '('
    let openCount = 0;
    for (const ch of state.expression) {
      if (ch === '(') openCount++;
      else if (ch === ')') openCount--;
    }
    if (openCount > 0) {
      state.expression += ')';
      renderDisplay();
    }
  }

  function insertEE() {
    clearErrorIfNeeded();
    if (state.justEvaluated) {
      state.expression = state.lastResultRaw;
      state.justEvaluated = false;
    }
    const seg = getCurrentNumberSegment();
    if (!seg || seg.includes('e')) {
      if (!state.expression) {
        state.expression = '1e';
        renderDisplay();
      }
      return;
    }
    state.expression += 'e';
    renderDisplay();
  }

  function applyReciprocal() {
    clearErrorIfNeeded();
    if (state.justEvaluated) {
      state.expression = `1÷(${state.lastResultRaw})`;
      state.justEvaluated = false;
      evaluateExpression();
      return;
    }
    if (!state.expression || state.expression === '0') {
      state.expression = '1÷(';
    } else {
      state.expression = `1÷(${state.expression})`;
    }
    renderDisplay();
  }

  function insertRandom() {
    const randVal = Number(Math.random().toFixed(6));
    insertPrefixOrConstant(String(randVal));
  }

  function toggleSign() {
    clearErrorIfNeeded();

    if (state.justEvaluated) {
      const negated = MathEngine.cleanFloat(-state.lastResult);
      state.lastResult = negated;
      state.lastResultRaw = String(negated);
      state.expression = state.lastResultRaw;
      renderDisplay(true);
      return;
    }

    if (!state.expression) {
      state.expression = '−';
      renderDisplay();
      return;
    }

    // If trailing exponent e.g. 1.5e -> 1.5e-
    if (state.expression.endsWith('e')) {
      state.expression += '-';
      renderDisplay();
      return;
    }
    if (state.expression.endsWith('e-')) {
      state.expression = state.expression.slice(0, -1);
      renderDisplay();
      return;
    }

    // Toggle sign of the entire expression if it's a single number
    if (/^[−-]?\d*\.?\d+$/.test(state.expression)) {
      if (state.expression.startsWith('−') || state.expression.startsWith('-')) {
        state.expression = state.expression.slice(1);
      } else {
        state.expression = '−' + state.expression;
      }
      renderDisplay();
      return;
    }

    // Toggle sign of trailing number in a longer expression
    const wrappedMatch = state.expression.match(/\([−-](\d*\.?\d+)\)$/);
    if (wrappedMatch) {
      state.expression = state.expression.slice(0, -wrappedMatch[0].length) + wrappedMatch[1];
      renderDisplay();
      return;
    }

    const numMatch = state.expression.match(/(\d*\.?\d+)$/);
    if (numMatch) {
      state.expression =
        state.expression.slice(0, -numMatch[0].length) + `(−${numMatch[1]})`;
      renderDisplay();
      return;
    }

    state.expression += '−';
    renderDisplay();
  }

  function backspace() {
    if (state.hasError) {
      clearAll(false);
      return;
    }

    if (state.justEvaluated) {
      state.justEvaluated = false;
      state.prevExpression = '';
      state.expression = state.lastResultRaw.slice(0, -1);
      renderDisplay();
      return;
    }

    if (!state.expression) return;

    // Delete atomic function tokens cleanly in one stroke
    for (const tok of ATOMIC_TOKENS) {
      if (state.expression.endsWith(tok)) {
        state.expression = state.expression.slice(0, -tok.length);
        renderDisplay();
        return;
      }
    }

    state.expression = state.expression.slice(0, -1);
    renderDisplay();
  }

  function clearAll(forceAll = false) {
    if (!forceAll && (state.expression || state.hasError)) {
      state.expression = '';
      state.hasError = false;
      state.errorMessage = '';
      state.justEvaluated = false;
    } else {
      state.expression = '';
      state.prevExpression = '';
      state.hasError = false;
      state.errorMessage = '';
      state.justEvaluated = false;
    }
    renderDisplay();
  }

  function autoCloseDisplayParens(expr) {
    let balance = 0;
    for (const ch of expr) {
      if (ch === '(') balance++;
      else if (ch === ')') balance--;
    }
    return balance > 0 ? expr + ')'.repeat(balance) : expr;
  }

  function evaluateExpression() {
    if (state.hasError) return;
    if (!state.expression) return;

    const exprToEval = state.expression;
    try {
      const value = MathEngine.evaluate(exprToEval, {
        angleMode: state.angleMode,
        ans: state.lastResult,
      });

      const formattedExpr = formatExpressionForDisplay(autoCloseDisplayParens(exprToEval));
      const formattedResult = MathEngine.formatResult(value);

      state.prevExpression = `${formattedExpr} =`;
      state.lastResult = value;
      state.lastResultRaw = String(value);
      state.expression = state.lastResultRaw;
      state.justEvaluated = true;
      state.hasError = false;
      state.errorMessage = '';

      addToHistory({
        expression: formattedExpr,
        rawExpression: exprToEval,
        result: value,
        formattedResult,
        angleMode: state.angleMode,
        timestamp: Date.now(),
      });

      renderDisplay(true);
    } catch (err) {
      state.hasError = true;
      state.errorMessage = err instanceof MathEngine.CalcError ? err.message : 'Syntax error';
      state.prevExpression = formatExpressionForDisplay(exprToEval);
      renderDisplay(true);
    }
  }

  /* ========================================================================
     Memory Registers
     ======================================================================== */
  function getCurrentNumericValue() {
    if (state.hasError) return null;
    if (state.justEvaluated) return state.lastResult;
    if (!state.expression) return 0;
    try {
      return MathEngine.evaluate(state.expression, {
        angleMode: state.angleMode,
        ans: state.lastResult,
      });
    } catch (_) {
      return null;
    }
  }

  function handleMemoryAction(action) {
    switch (action) {
      case 'mc':
        state.memory = 0;
        state.hasMemory = false;
        writeStorage(STORAGE_KEYS.memory, '0');
        updateMemoryUI();
        break;
      case 'mr':
        if (!state.hasMemory) return;
        insertPrefixOrConstant(String(state.memory));
        break;
      case 'ms': {
        const val = getCurrentNumericValue();
        if (val === null) return;
        state.memory = MathEngine.cleanFloat(val);
        state.hasMemory = true;
        writeStorage(STORAGE_KEYS.memory, String(state.memory));
        updateMemoryUI();
        break;
      }
      case 'm-plus': {
        const val = getCurrentNumericValue();
        if (val === null) return;
        state.memory = MathEngine.cleanFloat(state.memory + val);
        state.hasMemory = true;
        writeStorage(STORAGE_KEYS.memory, String(state.memory));
        updateMemoryUI();
        break;
      }
      case 'm-minus': {
        const val = getCurrentNumericValue();
        if (val === null) return;
        state.memory = MathEngine.cleanFloat(state.memory - val);
        state.hasMemory = true;
        writeStorage(STORAGE_KEYS.memory, String(state.memory));
        updateMemoryUI();
        break;
      }
    }
  }

  /* ========================================================================
     History Management
     ======================================================================== */
  function addToHistory(entry) {
    // Avoid consecutive exact duplicates
    const top = state.history[0];
    if (top && top.expression === entry.expression && top.formattedResult === entry.formattedResult) {
      return;
    }
    state.history.unshift(entry);
    if (state.history.length > MAX_HISTORY) {
      state.history.length = MAX_HISTORY;
    }
    writeStorage(STORAGE_KEYS.history, JSON.stringify(state.history));
    renderHistory();
  }

  function clearHistory() {
    state.history = [];
    writeStorage(STORAGE_KEYS.history, '[]');
    renderHistory();
  }

  function toggleHistory(forceState) {
    state.historyOpen = typeof forceState === 'boolean' ? forceState : !state.historyOpen;
    el.calculator.classList.toggle('history-open', state.historyOpen);
    el.historyToggleBtn.classList.toggle('is-active', state.historyOpen);
    el.historyToggleBtn.setAttribute('aria-expanded', String(state.historyOpen));
    el.historyPanel.setAttribute('aria-hidden', String(!state.historyOpen));
    if (el.historyScrim) {
      el.historyScrim.setAttribute('aria-hidden', String(!state.historyOpen));
    }
  }

  function renderHistory() {
    const hasItems = state.history.length > 0;
    el.historyBadge.hidden = !hasItems;
    el.clearHistoryBtn.style.visibility = hasItems ? 'visible' : 'hidden';

    // Remove existing items (keep empty state node)
    const oldItems = el.historyList.querySelectorAll('.history-item');
    oldItems.forEach((node) => node.remove());

    el.historyEmpty.style.display = hasItems ? 'none' : 'flex';

    if (!hasItems) return;

    const frag = document.createDocumentFragment();
    state.history.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.title = 'Click to reuse this expression';

      const exprDiv = document.createElement('div');
      exprDiv.className = 'history-item-expr';
      exprDiv.textContent = `${item.expression} =`;

      const resDiv = document.createElement('div');
      resDiv.className = 'history-item-res';
      resDiv.textContent = item.formattedResult;

      const metaDiv = document.createElement('div');
      metaDiv.className = 'history-item-meta';
      const timeStr = new Date(item.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      metaDiv.innerHTML = `<span>${item.angleMode || 'DEG'}</span><span>${timeStr}</span>`;

      btn.append(exprDiv, resDiv, metaDiv);
      btn.addEventListener('click', () => {
        state.hasError = false;
        state.errorMessage = '';
        state.prevExpression = `${item.expression} =`;
        state.expression = String(item.result);
        state.lastResult = item.result;
        state.lastResultRaw = String(item.result);
        state.justEvaluated = true;
        renderDisplay(true);
        toggleHistory(false);
      });

      frag.appendChild(btn);
    });

    el.historyList.appendChild(frag);
  }

  /* ========================================================================
     Copy Result & Shortcuts Modal
     ======================================================================== */
  async function copyCurrentResult() {
    const text = el.displayMain.textContent.replace(/,/g, '');
    if (!text || state.hasError) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      el.copyResultBtn.classList.add('is-copied');
      el.copyLabel.textContent = 'Copied';
      clearTimeout(copyTimeoutId);
      copyTimeoutId = setTimeout(() => {
        el.copyResultBtn.classList.remove('is-copied');
        el.copyLabel.textContent = 'Copy';
      }, 1500);
    } catch (_) {
      // Clipboard blocked
    }
  }

  function setModalOpen(open) {
    el.shortcutsModal.hidden = !open;
    if (open) {
      el.closeShortcutsBtn.focus();
    }
  }

  /* ========================================================================
     Event Delegation for Keypad & Controls
     ======================================================================== */
  function handleKeyClick(btn) {
    // 1. Shiftable scientific keys
    const shiftableId = btn.getAttribute('data-shiftable');
    if (shiftableId) {
      const cfg = getShiftableConfig(shiftableId);
      if (!cfg) return;
      if (cfg.action === 'insert' || cfg.action === 'constant') {
        insertPrefixOrConstant(cfg.value);
      } else if (cfg.action === 'postfix') {
        insertPostfix(cfg.value);
      } else if (cfg.action === 'operator') {
        insertOperator(cfg.value);
      } else if (cfg.action === 'reciprocal') {
        applyReciprocal();
      } else if (cfg.action === 'rand') {
        insertRandom();
      }
      return;
    }

    // 2. Named actions
    const action = btn.getAttribute('data-action');
    if (action) {
      switch (action) {
        case 'clear':
          clearAll(false);
          break;
        case 'backspace':
          backspace();
          break;
        case 'evaluate':
          evaluateExpression();
          break;
        case 'negate':
          toggleSign();
          break;
        case 'toggle-shift':
          state.shift = !state.shift;
          updateShiftableKeys();
          break;
        case 'toggle-hyp':
          state.hyp = !state.hyp;
          updateShiftableKeys();
          break;
        case 'cycle-angle':
          cycleAngleMode();
          break;
        case 'ee':
          insertEE();
          break;
      }
      return;
    }

    // 3. Direct insert keys
    const insertVal = btn.getAttribute('data-insert');
    if (insertVal !== null) {
      if (/^[0-9.]$/.test(insertVal)) {
        insertDigitOrDot(insertVal);
      } else if (insertVal === '(' || insertVal === ')') {
        insertParen(insertVal);
      } else if (insertVal === '%') {
        insertPostfix('%');
      } else if (['+', '−', '×', '÷', ' mod '].includes(insertVal)) {
        insertOperator(insertVal);
      } else {
        insertPrefixOrConstant(insertVal);
      }
    }
  }

  function flashButtonForKey(key) {
    const selector = `.key[data-key="${CSS.escape(key)}"]`;
    const btn = document.querySelector(selector);
    if (!btn) return;
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 120);
  }

  function bindEvents() {
    // Mode switcher
    el.modeStandardBtn.addEventListener('click', () => setMode('standard'));
    el.modeScientificBtn.addEventListener('click', () => setMode('scientific'));

    // Header actions
    el.historyToggleBtn.addEventListener('click', () => toggleHistory());
    el.closeHistoryBtn.addEventListener('click', () => toggleHistory(false));
    if (el.historyScrim) {
      el.historyScrim.addEventListener('click', () => toggleHistory(false));
    }
    el.clearHistoryBtn.addEventListener('click', clearHistory);
    el.themeToggleBtn.addEventListener('click', toggleTheme);
    el.shortcutsBtn.addEventListener('click', () => setModalOpen(true));
    el.closeShortcutsBtn.addEventListener('click', () => setModalOpen(false));

    // Close modal on backdrop click
    el.shortcutsModal.addEventListener('click', (e) => {
      if (e.target === el.shortcutsModal) setModalOpen(false);
    });

    // Display meta controls
    el.angleStatusBtn.addEventListener('click', cycleAngleMode);
    el.memoryStatusBtn.addEventListener('click', () => handleMemoryAction('mr'));
    el.copyResultBtn.addEventListener('click', copyCurrentResult);

    // Memory bar
    el.memoryBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.mem-btn');
      if (!btn || btn.disabled) return;
      handleMemoryAction(btn.getAttribute('data-action'));
    });

    // Keypad event delegation
    el.keypadLayout.addEventListener('click', (e) => {
      const btn = e.target.closest('.key');
      if (!btn) return;
      handleKeyClick(btn);
    });

    // Keyboard Support
    document.addEventListener('keydown', (e) => {
      // Allow modal or history Esc
      if (!el.shortcutsModal.hidden) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setModalOpen(false);
        }
        return;
      }

      if (state.historyOpen && e.key === 'Escape') {
        e.preventDefault();
        toggleHistory(false);
        return;
      }

      // Copy / Paste support
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const selection = window.getSelection && window.getSelection().toString();
        if (!selection) {
          e.preventDefault();
          copyCurrentResult();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key;

      if (/^[0-9.]$/.test(k)) {
        e.preventDefault();
        flashButtonForKey(k);
        insertDigitOrDot(k);
        return;
      }

      if (k === '+') {
        e.preventDefault();
        flashButtonForKey('+');
        insertOperator('+');
      } else if (k === '-') {
        e.preventDefault();
        flashButtonForKey('-');
        insertOperator('−');
      } else if (k === '*') {
        e.preventDefault();
        flashButtonForKey('*');
        insertOperator('×');
      } else if (k === '/') {
        e.preventDefault();
        flashButtonForKey('/');
        insertOperator('÷');
      } else if (k === '^') {
        e.preventDefault();
        flashButtonForKey('^');
        insertOperator('^');
      } else if (k === '%') {
        e.preventDefault();
        flashButtonForKey('%');
        insertPostfix('%');
      } else if (k === '!') {
        e.preventDefault();
        flashButtonForKey('!');
        insertPostfix('!');
      } else if (k === '(' || k === ')') {
        e.preventDefault();
        flashButtonForKey(k);
        insertParen(k);
      } else if (k === 'Enter' || k === '=') {
        e.preventDefault();
        flashButtonForKey('Enter');
        evaluateExpression();
      } else if (k === 'Backspace') {
        e.preventDefault();
        flashButtonForKey('Backspace');
        backspace();
      } else if (k === 'Escape' || k === 'Delete') {
        e.preventDefault();
        flashButtonForKey('Escape');
        clearAll(k === 'Escape' && !state.expression);
      } else if (k === '?') {
        e.preventDefault();
        setModalOpen(true);
      } else {
        // Convenient scientific & app letter shortcuts
        const lower = k.toLowerCase();
        if (lower === 's') {
          e.preventDefault();
          insertPrefixOrConstant('sin(');
        } else if (lower === 'c') {
          e.preventDefault();
          insertPrefixOrConstant('cos(');
        } else if (lower === 't') {
          e.preventDefault();
          insertPrefixOrConstant('tan(');
        } else if (lower === 'l') {
          e.preventDefault();
          insertPrefixOrConstant('ln(');
        } else if (lower === 'g') {
          e.preventDefault();
          insertPrefixOrConstant('log(');
        } else if (lower === 'r') {
          e.preventDefault();
          insertPrefixOrConstant('√(');
        } else if (lower === 'p') {
          e.preventDefault();
          insertPrefixOrConstant('π');
        } else if (lower === 'e') {
          e.preventDefault();
          insertPrefixOrConstant('e');
        } else if (lower === 'h') {
          e.preventDefault();
          toggleHistory();
        } else if (lower === 'd') {
          e.preventDefault();
          toggleTheme();
        } else if (lower === 'm') {
          e.preventDefault();
          setMode(state.mode === 'scientific' ? 'standard' : 'scientific');
        }
      }
    });

    // Paste expression support
    document.addEventListener('paste', (e) => {
      if (!el.shortcutsModal.hidden) return;
      const text = (e.clipboardData || window.clipboardData).getData('text');
      if (!text) return;
      const cleaned = text.trim();
      if (/^[0-9+\-*/^().%\s!πe×÷−]+$/i.test(cleaned)) {
        e.preventDefault();
        clearErrorIfNeeded();
        if (state.justEvaluated) {
          state.expression = '';
          state.justEvaluated = false;
        }
        state.expression += cleaned
          .replace(/\*/g, '×')
          .replace(/\//g, '÷')
          .replace(/-/g, '−');
        renderDisplay();
      }
    });
  }

  /* ========================================================================
     Initialize
     ======================================================================== */
  function init() {
    loadPreferences();
    updateAngleUI();
    updateShiftableKeys();
    updateMemoryUI();
    renderHistory();
    renderDisplay();
    bindEvents();
  }

  init();
})();
