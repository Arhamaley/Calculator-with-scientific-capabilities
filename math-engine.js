/**
 * Precision Scientific Math Engine
 * Supports standard arithmetic, scientific functions, implicit multiplication,
 * DEG/RAD/GRAD angle modes, factorials (including Lanczos Gamma), and IEEE-754 cleanup.
 */

(function (global) {
  'use strict';

  const EPSILON = 1e-12;

  const CONSTANTS = {
    'π': Math.PI,
    'pi': Math.PI,
    'e': Math.E,
  };

  const FUNCTIONS = new Set([
    'sin', 'cos', 'tan',
    'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh',
    'asinh', 'acosh', 'atanh',
    'log', 'ln', 'log2',
    'sqrt', 'cbrt', 'abs',
    'exp', 'floor', 'ceil', 'round',
  ]);

  const BINARY_OPS = {
    '+': { prec: 1, assoc: 'L' },
    '-': { prec: 1, assoc: 'L' },
    '*': { prec: 2, assoc: 'L' },
    '/': { prec: 2, assoc: 'L' },
    'mod': { prec: 2, assoc: 'L' },
    '^': { prec: 4, assoc: 'R' },
    'yroot': { prec: 4, assoc: 'R' },
  };

  /**
   * Lanczos approximation for Gamma function (used for non-integer factorials).
   */
  function gamma(z) {
    const g = 7;
    const p = [
      0.99999999999980993,
      676.5203681218851,
      -1259.1392167224028,
      771.32342877765313,
      -176.61502916214059,
      12.507343278686905,
      -0.13857109526572012,
      9.9843695780195716e-6,
      1.5056327351493116e-7,
    ];
    if (z < 0.5) {
      return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    }
    z -= 1;
    let x = p[0];
    for (let i = 1; i < g + 2; i++) {
      x += p[i] / (z + i);
    }
    const t = z + g + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n) {
    if (!Number.isFinite(n)) throw new CalcError('Invalid factorial');
    if (n < 0 && Math.abs(n - Math.round(n)) < EPSILON) {
      throw new CalcError('Domain error');
    }
    if (n > 170) throw new CalcError('Overflow');
    if (n >= 0 && Math.abs(n - Math.round(n)) < EPSILON) {
      const k = Math.round(n);
      let res = 1;
      for (let i = 2; i <= k; i++) res *= i;
      return res;
    }
    const res = gamma(n + 1);
    if (!Number.isFinite(res)) throw new CalcError('Overflow');
    return res;
  }

  class CalcError extends Error {
    constructor(message) {
      super(message);
      this.name = 'CalcError';
    }
  }

  function toRadians(val, angleMode) {
    if (angleMode === 'DEG') return (val * Math.PI) / 180;
    if (angleMode === 'GRAD') return (val * Math.PI) / 200;
    return val;
  }

  function fromRadians(val, angleMode) {
    if (angleMode === 'DEG') return (val * 180) / Math.PI;
    if (angleMode === 'GRAD') return (val * 200) / Math.PI;
    return val;
  }

  /**
   * Snap near-zero floating point trig noise (e.g., sin(180°) -> 0)
   * and detect exact asymptotes for tan(90° + 180°k).
   */
  function trigSafe(fnName, val, angleMode) {
    if (angleMode === 'DEG') {
      const mod180 = ((val % 180) + 180) % 180;
      if (fnName === 'sin' && (Math.abs(mod180) < EPSILON || Math.abs(mod180 - 180) < EPSILON)) {
        return 0;
      }
      if (fnName === 'cos' && Math.abs(mod180 - 90) < EPSILON) {
        return 0;
      }
      if (fnName === 'tan') {
        if (Math.abs(mod180 - 90) < EPSILON) throw new CalcError('Undefined');
        if (Math.abs(mod180) < EPSILON || Math.abs(mod180 - 180) < EPSILON) return 0;
        if (Math.abs(mod180 - 45) < EPSILON) return 1;
        if (Math.abs(mod180 - 135) < EPSILON) return -1;
      }
    } else if (angleMode === 'GRAD') {
      const mod200 = ((val % 200) + 200) % 200;
      if (fnName === 'sin' && (Math.abs(mod200) < EPSILON || Math.abs(mod200 - 200) < EPSILON)) {
        return 0;
      }
      if (fnName === 'cos' && Math.abs(mod200 - 100) < EPSILON) {
        return 0;
      }
      if (fnName === 'tan') {
        if (Math.abs(mod200 - 100) < EPSILON) throw new CalcError('Undefined');
        if (Math.abs(mod200) < EPSILON || Math.abs(mod200 - 200) < EPSILON) return 0;
      }
    } else {
      // RAD mode: check exact multiples of PI/2 for tan
      const halfPiRatio = val / (Math.PI / 2);
      const nearest = Math.round(halfPiRatio);
      if (Math.abs(halfPiRatio - nearest) < 1e-12) {
        if (fnName === 'sin' && nearest % 2 === 0) return 0;
        if (fnName === 'cos' && Math.abs(nearest % 2) === 1) return 0;
        if (fnName === 'tan') {
          if (Math.abs(nearest % 2) === 1) throw new CalcError('Undefined');
          return 0;
        }
      }
    }

    const rad = toRadians(val, angleMode);
    if (fnName === 'sin') return Math.sin(rad);
    if (fnName === 'cos') return Math.cos(rad);
    if (fnName === 'tan') return Math.tan(rad);
    return NaN;
  }

  function applyFunction(name, arg, angleMode) {
    switch (name) {
      case 'sin':
      case 'cos':
      case 'tan':
        return trigSafe(name, arg, angleMode);
      case 'asin':
        if (arg < -1 || arg > 1) throw new CalcError('Domain error');
        return fromRadians(Math.asin(arg), angleMode);
      case 'acos':
        if (arg < -1 || arg > 1) throw new CalcError('Domain error');
        return fromRadians(Math.acos(arg), angleMode);
      case 'atan':
        return fromRadians(Math.atan(arg), angleMode);
      case 'sinh':
        return Math.sinh(arg);
      case 'cosh':
        return Math.cosh(arg);
      case 'tanh':
        return Math.tanh(arg);
      case 'asinh':
        return Math.asinh(arg);
      case 'acosh':
        if (arg < 1) throw new CalcError('Domain error');
        return Math.acosh(arg);
      case 'atanh':
        if (arg <= -1 || arg >= 1) throw new CalcError('Domain error');
        return Math.atanh(arg);
      case 'log':
        if (arg <= 0) throw new CalcError('Domain error');
        return Math.log10(arg);
      case 'log2':
        if (arg <= 0) throw new CalcError('Domain error');
        return Math.log2(arg);
      case 'ln':
        if (arg <= 0) throw new CalcError('Domain error');
        return Math.log(arg);
      case 'sqrt':
        if (arg < 0) throw new CalcError('Domain error');
        return Math.sqrt(arg);
      case 'cbrt':
        return Math.cbrt(arg);
      case 'abs':
        return Math.abs(arg);
      case 'exp':
        return Math.exp(arg);
      case 'floor':
        return Math.floor(arg);
      case 'ceil':
        return Math.ceil(arg);
      case 'round':
        return Math.round(arg);
      default:
        throw new CalcError(`Unknown function: ${name}`);
    }
  }

  /**
   * Normalize display symbols into canonical parser characters.
   */
  function normalizeInput(expr) {
    return String(expr)
      .replace(/sinh\u207B\u00B9/g, 'asinh')
      .replace(/cosh\u207B\u00B9/g, 'acosh')
      .replace(/tanh\u207B\u00B9/g, 'atanh')
      .replace(/sin\u207B\u00B9/g, 'asin')
      .replace(/cos\u207B\u00B9/g, 'acos')
      .replace(/tan\u207B\u00B9/g, 'atan')
      .replace(/log\u2082/g, 'log2')
      .replace(/\u02B8\u221A/g, ' yroot ') // ʸ√
      .replace(/\u00D7/g, '*')            // ×
      .replace(/\u00F7/g, '/')            // ÷
      .replace(/\u2212/g, '-')            // −
      .replace(/\u2013/g, '-')            // –
      .replace(/\u221A/g, 'sqrt ')        // √
      .replace(/\u221B/g, 'cbrt ')        // ∛
      .replace(/,/g, '')                  // strip thousands separators
      .trim();
  }

  /**
   * Tokenize normalized expression string.
   */
  function tokenize(rawExpr, ansValue = 0) {
    const expr = normalizeInput(rawExpr);
    const tokens = [];
    let i = 0;

    while (i < expr.length) {
      const ch = expr[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Numbers (including scientific notation like 1.5e-3 or 2E+5)
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        let hasDot = false;
        while (i < expr.length && /[0-9.]/.test(expr[i])) {
          if (expr[i] === '.') {
            if (hasDot) throw new CalcError('Syntax error');
            hasDot = true;
          }
          numStr += expr[i++];
        }
        if (numStr === '.') throw new CalcError('Syntax error');

        // Scientific exponent part: e/E followed by optional +/- and digits
        if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
          const next = expr[i + 1];
          const afterNext = expr[i + 2];
          const isExpSign = (next === '+' || next === '-') && /[0-9]/.test(afterNext || '');
          const isExpDigit = /[0-9]/.test(next || '');
          if (isExpSign || isExpDigit) {
            numStr += expr[i++];
            if (expr[i] === '+' || expr[i] === '-') {
              numStr += expr[i++];
            }
            while (i < expr.length && /[0-9]/.test(expr[i])) {
              numStr += expr[i++];
            }
          }
        }

        const val = Number(numStr);
        if (Number.isNaN(val)) throw new CalcError('Syntax error');
        tokens.push({ type: 'NUMBER', value: val });
        continue;
      }

      // Pi symbol
      if (ch === 'π') {
        tokens.push({ type: 'NUMBER', value: Math.PI });
        i++;
        continue;
      }

      // Identifiers: functions, constants, Ans, mod, yroot
      if (/[a-zA-Z]/.test(ch)) {
        let ident = '';
        while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
          ident += expr[i++];
        }
        // Special case for log2 function
        if (ident.toLowerCase() === 'log' && expr[i] === '2' && !/[0-9.]/.test(expr[i + 1] || '')) {
          ident += expr[i++];
        }
        const lower = ident.toLowerCase();

        if (lower === 'ans') {
          tokens.push({ type: 'NUMBER', value: Number.isFinite(ansValue) ? ansValue : 0 });
        } else if (lower === 'mod') {
          tokens.push({ type: 'OP', value: 'mod' });
        } else if (lower === 'yroot') {
          tokens.push({ type: 'OP', value: 'yroot' });
        } else if (FUNCTIONS.has(lower)) {
          tokens.push({ type: 'FUNC', value: lower });
        } else if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
          tokens.push({ type: 'NUMBER', value: CONSTANTS[lower] });
        } else {
          // Handle concatenated identifiers like "2pi" already split by number,
          // or "esin(1)" -> e * sin(1)
          if (lower.startsWith('e') && FUNCTIONS.has(lower.slice(1))) {
            tokens.push({ type: 'NUMBER', value: Math.E });
            tokens.push({ type: 'FUNC', value: lower.slice(1) });
          } else if (lower.startsWith('pi') && FUNCTIONS.has(lower.slice(2))) {
            tokens.push({ type: 'NUMBER', value: Math.PI });
            tokens.push({ type: 'FUNC', value: lower.slice(2) });
          } else {
            throw new CalcError(`Unknown token: ${ident}`);
          }
        }
        continue;
      }

      if (ch === '(') {
        tokens.push({ type: 'LPAREN', value: '(' });
        i++;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: 'RPAREN', value: ')' });
        i++;
        continue;
      }
      if (ch === '!' || ch === '%') {
        tokens.push({ type: 'POSTFIX', value: ch });
        i++;
        continue;
      }
      if ('+-*/^'.includes(ch)) {
        tokens.push({ type: 'OP', value: ch });
        i++;
        continue;
      }

      throw new CalcError(`Unexpected character: ${ch}`);
    }

    return insertImplicitMultiplication(autoCloseParens(tokens));
  }

  /**
   * Automatically append missing closing parentheses.
   */
  function autoCloseParens(tokens) {
    let balance = 0;
    for (const t of tokens) {
      if (t.type === 'LPAREN') balance++;
      else if (t.type === 'RPAREN') balance--;
      if (balance < 0) throw new CalcError('Mismatched parentheses');
    }
    const result = tokens.slice();
    while (balance > 0) {
      result.push({ type: 'RPAREN', value: ')' });
      balance--;
    }
    return result;
  }

  /**
   * Insert '*' between adjacent value-ending and value-starting tokens:
   * e.g., 2π, 3(4+5), (2+1)(3+4), 2sin(30), 5!2, 50%(10)
   */
  function insertImplicitMultiplication(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const curr = tokens[i];
      if (i > 0) {
        const prev = tokens[i - 1];
        const prevEndsValue =
          prev.type === 'NUMBER' || prev.type === 'RPAREN' || prev.type === 'POSTFIX';
        const currStartsValue =
          curr.type === 'NUMBER' || curr.type === 'LPAREN' || curr.type === 'FUNC';
        if (prevEndsValue && currStartsValue) {
          out.push({ type: 'OP', value: '*' });
        }
      }
      out.push(curr);
    }
    return out;
  }

  /**
   * Recursive Descent Parser & Evaluator
   * Precedence (lowest to highest):
   * 1. Add / Sub (+, -)
   * 2. Mul / Div / Mod (*, /, mod)
   * 3. Unary (+, -) — note: -2^2 = -(2^2) = -4 (standard math convention!)
   * 4. Power / Nth-Root (^, yroot) — right-associative
   * 5. Postfix (!, %)
   * 6. Primary (number, parens, function calls)
   */
  function evaluate(expression, options = {}) {
    const angleMode = options.angleMode || 'DEG';
    const ans = options.ans !== undefined ? options.ans : 0;

    if (!expression || !String(expression).trim()) {
      return 0;
    }

    const tokens = tokenize(expression, ans);
    if (tokens.length === 0) return 0;

    let pos = 0;

    function peek() {
      return tokens[pos];
    }

    function consume() {
      return tokens[pos++];
    }

    function parseAddSub() {
      let left = parseMulDiv();
      while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseMulDiv() {
      let left = parseUnary();
      while (
        peek() &&
        peek().type === 'OP' &&
        (peek().value === '*' || peek().value === '/' || peek().value === 'mod')
      ) {
        const op = consume().value;
        const right = parseUnary();
        if (op === '*') {
          left = left * right;
        } else if (op === '/') {
          if (right === 0) throw new CalcError('Cannot divide by zero');
          left = left / right;
        } else {
          if (right === 0) throw new CalcError('Cannot divide by zero');
          left = left % right;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      if (peek() && peek().type === 'OP' && (peek().value === '^' || peek().value === 'yroot')) {
        const op = consume().value;
        const exp = parseUnary(); // allows 2^-3 and right-associativity 2^3^2 = 2^(3^2)
        if (op === '^') {
          const res = Math.pow(base, exp);
          if (Number.isNaN(res)) throw new CalcError('Domain error');
          return res;
        } else {
          // base yroot exp => exp-th root of base (e.g. 27 yroot 3 = 3)
          if (exp === 0) throw new CalcError('Domain error');
          if (base < 0) {
            // Allow odd integer roots of negative numbers
            if (Math.abs(exp - Math.round(exp)) < EPSILON && Math.abs(Math.round(exp) % 2) === 1) {
              return -Math.pow(-base, 1 / exp);
            }
            throw new CalcError('Domain error');
          }
          return Math.pow(base, 1 / exp);
        }
      }
      return base;
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'POSTFIX') {
        const op = consume().value;
        if (op === '!') {
          val = factorial(val);
        } else if (op === '%') {
          val = val / 100;
        }
      }
      return val;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new CalcError('Incomplete expression');

      if (tok.type === 'NUMBER') {
        consume();
        return tok.value;
      }

      if (tok.type === 'FUNC') {
        const fnName = consume().value;
        let arg;
        if (peek() && peek().type === 'LPAREN') {
          consume();
          arg = parseAddSub();
          if (!peek() || peek().type !== 'RPAREN') {
            throw new CalcError('Missing closing parenthesis');
          }
          consume();
        } else {
          // Support shorthand like sin 30 or √9
          arg = parseUnary();
        }
        return applyFunction(fnName, arg, angleMode);
      }

      if (tok.type === 'LPAREN') {
        consume();
        if (peek() && peek().type === 'RPAREN') {
          throw new CalcError('Empty parentheses');
        }
        const val = parseAddSub();
        if (!peek() || peek().type !== 'RPAREN') {
          throw new CalcError('Missing closing parenthesis');
        }
        consume();
        return val;
      }

      throw new CalcError('Syntax error');
    }

    const rawResult = parseAddSub();
    if (pos < tokens.length) {
      throw new CalcError('Syntax error');
    }
    if (!Number.isFinite(rawResult)) {
      if (Number.isNaN(rawResult)) throw new CalcError('Undefined');
      throw new CalcError('Overflow');
    }

    return cleanFloat(rawResult);
  }

  /**
   * Remove IEEE-754 binary floating-point representation artifacts
   * e.g. 0.1 + 0.2 -> 0.3, -0 -> 0
   */
  function cleanFloat(num) {
    if (!Number.isFinite(num)) return num;
    if (Object.is(num, -0) || Math.abs(num) === 0) return 0;

    // 12 significant digits precision check catches 0.30000000000000004 and 1.9999999999999998
    const rounded12 = Number(num.toPrecision(12));
    if (Math.abs(num - rounded12) <= Math.abs(num) * 1e-12) {
      return Object.is(rounded12, -0) ? 0 : rounded12;
    }
    return num;
  }

  /**
   * Format a numeric result for crisp human-readable display.
   */
  function formatResult(num, options = {}) {
    const useGrouping = options.grouping !== false;
    if (!Number.isFinite(num)) return 'Error';
    const cleaned = cleanFloat(num);
    if (cleaned === 0) return '0';

    const abs = Math.abs(cleaned);
    // Use scientific notation for very large or very small numbers
    if (abs >= 1e12 || (abs > 0 && abs < 1e-7)) {
      const expStr = cleaned.toExponential(8);
      // Trim trailing zeros in mantissa: 1.50000000e+12 -> 1.5e+12
      return expStr.replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e');
    }

    let str = String(cleaned);
    // Guard against JS emitting exponential notation within range
    if (str.includes('e') || str.includes('E')) {
      str = cleaned.toFixed(10).replace(/\.?0+$/, '');
    }

    if (!useGrouping) return str;

    const parts = str.split('.');
    const intPart = parts[0];
    const decPart = parts[1];
    const sign = intPart.startsWith('-') ? '-' : '';
    const digits = sign ? intPart.slice(1) : intPart;
    const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return decPart !== undefined ? `${sign}${grouped}.${decPart}` : `${sign}${grouped}`;
  }

  const MathEngine = {
    evaluate,
    formatResult,
    cleanFloat,
    CalcError,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MathEngine;
  } else {
    global.MathEngine = MathEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
