/**
 * Tiny, 100% safe recursive-descent boolean & comparison expression parser/evaluator
 * for <sim-gate when="...">. Zero eval(), zero new Function(), zero prototype lookup.
 */

export class ExprSyntaxError extends Error {
  readonly pos: number;
  constructor(message: string, pos: number) {
    super(`${message} (at position ${pos})`);
    this.name = 'ExprSyntaxError';
    this.pos = pos;
  }
}

type TokenKind =
  | 'number'
  | 'ident'
  | 'bool'
  | 'string'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'eof';

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

export type ExprNode =
  | { kind: 'number'; value: number }
  | { kind: 'bool'; value: boolean }
  | { kind: 'string'; value: string }
  | { kind: 'ident'; name: string }
  | { kind: 'unary'; op: '!' | '-' | '+'; operand: ExprNode }
  | {
      kind: 'binary';
      op: '||' | '&&' | '>' | '>=' | '<' | '<=' | '==' | '!=' | '+' | '-' | '*' | '/';
      left: ExprNode;
      right: ExprNode;
    };

export type ExprVars = Record<string, number | boolean | string | undefined>;

const TWO_CHAR_OPS = new Set(['>=', '<=', '==', '!=', '&&', '||']);
const ONE_CHAR_OPS = new Set(['>', '<', '!', '+', '-', '*', '/']);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen', value: '(', pos: i++ });
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen', value: ')', pos: i++ });
      continue;
    }

    // Two-character operators
    if (i + 1 < len) {
      const two = source.slice(i, i + 2);
      if (TWO_CHAR_OPS.has(two)) {
        tokens.push({ kind: 'op', value: two, pos: i });
        i += 2;
        continue;
      }
    }

    // Single-character operators
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ kind: 'op', value: ch, pos: i++ });
      continue;
    }

    // Number literal (integer or decimal, optional leading dot)
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < len && source[i + 1] >= '0' && source[i + 1] <= '9')) {
      const start = i;
      let sawDot = false;
      while (i < len) {
        const c = source[i];
        if (c >= '0' && c <= '9') {
          i++;
        } else if (c === '.' && !sawDot) {
          sawDot = true;
          i++;
        } else {
          break;
        }
      }
      // Reject malformed trailing identifier directly attached to number (e.g. "10foo")
      if (i < len && ((source[i] >= 'a' && source[i] <= 'z') || (source[i] >= 'A' && source[i] <= 'Z') || source[i] === '_')) {
        throw new ExprSyntaxError(`Unexpected character '${source[i]}' after number`, i);
      }
      tokens.push({ kind: 'number', value: source.slice(start, i), pos: start });
      continue;
    }

    // String literal ('...' or "...")
    if (ch === "'" || ch === '"') {
      const quote = ch;
      const start = i++;
      let out = '';
      let closed = false;
      while (i < len) {
        const c = source[i++];
        if (c === '\\' && i < len) {
          out += source[i++];
        } else if (c === quote) {
          closed = true;
          break;
        } else {
          out += c;
        }
      }
      if (!closed) {
        throw new ExprSyntaxError('Unterminated string literal', start);
      }
      tokens.push({ kind: 'string', value: out, pos: start });
      continue;
    }

    // Identifier or boolean keyword
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const start = i++;
      while (i < len) {
        const c = source[i];
        if (
          (c >= 'a' && c <= 'z') ||
          (c >= 'A' && c <= 'Z') ||
          (c >= '0' && c <= '9') ||
          c === '_'
        ) {
          i++;
        } else {
          break;
        }
      }
      const word = source.slice(start, i);
      if (word === 'true' || word === 'false') {
        tokens.push({ kind: 'bool', value: word, pos: start });
      } else {
        tokens.push({ kind: 'ident', value: word, pos: start });
      }
      continue;
    }

    throw new ExprSyntaxError(`Unexpected character '${ch}'`, i);
  }

  tokens.push({ kind: 'eof', value: '', pos: len });
  return tokens;
}

class Parser {
  private tokens: Token[];
  private idx = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.idx];
  }

  private next(): Token {
    return this.tokens[this.idx++];
  }

  parse(): ExprNode {
    if (this.peek().kind === 'eof') {
      throw new ExprSyntaxError('Empty expression', 0);
    }
    const node = this.parseOr();
    if (this.peek().kind !== 'eof') {
      throw new ExprSyntaxError(`Unexpected token '${this.peek().value}'`, this.peek().pos);
    }
    return node;
  }

  private parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.peek().kind === 'op' && this.peek().value === '||') {
      this.next();
      const right = this.parseAnd();
      left = { kind: 'binary', op: '||', left, right };
    }
    return left;
  }

  private parseAnd(): ExprNode {
    let left = this.parseNot();
    while (this.peek().kind === 'op' && this.peek().value === '&&') {
      this.next();
      const right = this.parseNot();
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseNot(): ExprNode {
    if (this.peek().kind === 'op' && this.peek().value === '!') {
      this.next();
      return { kind: 'unary', op: '!', operand: this.parseNot() };
    }
    return this.parseComparison();
  }

  private parseComparison(): ExprNode {
    const left = this.parseAdditive();
    const tok = this.peek();
    if (
      tok.kind === 'op' &&
      (tok.value === '>' ||
        tok.value === '>=' ||
        tok.value === '<' ||
        tok.value === '<=' ||
        tok.value === '==' ||
        tok.value === '!=')
    ) {
      this.next();
      const right = this.parseAdditive();
      return {
        kind: 'binary',
        op: tok.value as '>' | '>=' | '<' | '<=' | '==' | '!=',
        left,
        right,
      };
    }
    return left;
  }

  private parseAdditive(): ExprNode {
    let left = this.parseMultiplicative();
    while (this.peek().kind === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value as '+' | '-';
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMultiplicative(): ExprNode {
    let left = this.parseUnary();
    while (this.peek().kind === 'op' && (this.peek().value === '*' || this.peek().value === '/')) {
      const op = this.next().value as '*' | '/';
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): ExprNode {
    if (this.peek().kind === 'op' && (this.peek().value === '-' || this.peek().value === '+')) {
      const op = this.next().value as '-' | '+';
      return { kind: 'unary', op, operand: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ExprNode {
    const tok = this.peek();
    if (tok.kind === 'number') {
      this.next();
      const value = Number(tok.value);
      if (!Number.isFinite(value)) {
        throw new ExprSyntaxError(`Invalid number '${tok.value}'`, tok.pos);
      }
      return { kind: 'number', value };
    }
    if (tok.kind === 'bool') {
      this.next();
      return { kind: 'bool', value: tok.value === 'true' };
    }
    if (tok.kind === 'string') {
      this.next();
      return { kind: 'string', value: tok.value };
    }
    if (tok.kind === 'ident') {
      this.next();
      return { kind: 'ident', name: tok.value };
    }
    if (tok.kind === 'lparen') {
      this.next();
      const inner = this.parseOr();
      if (this.peek().kind !== 'rparen') {
        throw new ExprSyntaxError("Expected ')'", this.peek().pos);
      }
      this.next();
      return inner;
    }
    throw new ExprSyntaxError(
      tok.kind === 'eof' ? 'Unexpected end of expression' : `Unexpected token '${tok.value}'`,
      tok.pos,
    );
  }
}

export function parseExpression(source: string): ExprNode {
  const tokens = tokenize(source);
  return new Parser(tokens).parse();
}

type EvalValue = number | boolean | string | undefined;

function toNumber(v: EvalValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return Number.NaN;
}

function toBool(v: EvalValue): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) && v !== 0;
  if (typeof v === 'string') return v.length > 0;
  return false;
}

function evalNode(node: ExprNode, vars: ExprVars): EvalValue {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'bool':
      return node.value;
    case 'string':
      return node.value;
    case 'ident':
      // Own-property check only — completely immune to prototype chain lookup
      return Object.prototype.hasOwnProperty.call(vars, node.name) ? vars[node.name] : undefined;
    case 'unary': {
      const v = evalNode(node.operand, vars);
      if (node.op === '!') return !toBool(v);
      const n = toNumber(v);
      return node.op === '-' ? -n : +n;
    }
    case 'binary': {
      if (node.op === '&&') {
        return toBool(evalNode(node.left, vars)) && toBool(evalNode(node.right, vars));
      }
      if (node.op === '||') {
        return toBool(evalNode(node.left, vars)) || toBool(evalNode(node.right, vars));
      }
      const l = evalNode(node.left, vars);
      const r = evalNode(node.right, vars);
      switch (node.op) {
        case '+':
          return toNumber(l) + toNumber(r);
        case '-':
          return toNumber(l) - toNumber(r);
        case '*':
          return toNumber(l) * toNumber(r);
        case '/': {
          const denom = toNumber(r);
          return denom === 0 ? Number.NaN : toNumber(l) / denom;
        }
        case '>':
          return toNumber(l) > toNumber(r);
        case '>=':
          return toNumber(l) >= toNumber(r);
        case '<':
          return toNumber(l) < toNumber(r);
        case '<=':
          return toNumber(l) <= toNumber(r);
        case '==':
          if (typeof l === 'string' || typeof r === 'string') return l === r;
          if (typeof l === 'boolean' && typeof r === 'boolean') return l === r;
          return toNumber(l) === toNumber(r);
        case '!=':
          if (typeof l === 'string' || typeof r === 'string') return l !== r;
          if (typeof l === 'boolean' && typeof r === 'boolean') return l !== r;
          return toNumber(l) !== toNumber(r);
      }
    }
  }
}

export function evaluateExpression(sourceOrAst: string | ExprNode, vars: ExprVars): boolean {
  const ast = typeof sourceOrAst === 'string' ? parseExpression(sourceOrAst) : sourceOrAst;
  return toBool(evalNode(ast, vars));
}

/** Extract maximum day threshold referenced in an expression like `day >= 60` for <sim-gate> fast-run. */
export function extractDayTarget(ast: ExprNode): number | null {
  let maxDay: number | null = null;
  function walk(n: ExprNode): void {
    if (n.kind === 'binary') {
      if (
        (n.op === '>=' || n.op === '>') &&
        n.left.kind === 'ident' &&
        n.left.name === 'day' &&
        n.right.kind === 'number'
      ) {
        const target = n.op === '>' ? Math.floor(n.right.value) + 1 : Math.ceil(n.right.value);
        if (maxDay === null || target > maxDay) maxDay = target;
      }
      walk(n.left);
      walk(n.right);
    } else if (n.kind === 'unary') {
      walk(n.operand);
    }
  }
  walk(ast);
  return maxDay;
}

/** Build a compact human-readable progress string for <sim-gate> while waiting. */
export function describeExpressionProgress(ast: ExprNode, vars: ExprVars): string {
  const parts: string[] = [];

  function fmtVal(v: EvalValue): string {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return '—';
      return Math.abs(v) >= 10 || Number.isInteger(v) ? String(Math.round(v * 10) / 10) : v.toFixed(2);
    }
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (typeof v === 'string') return v;
    return '—';
  }

  function collect(n: ExprNode): void {
    if (n.kind === 'binary' && (n.op === '&&' || n.op === '||')) {
      collect(n.left);
      collect(n.right);
      return;
    }
    if (n.kind === 'binary' && (n.op === '>' || n.op === '>=' || n.op === '<' || n.op === '<=' || n.op === '==' || n.op === '!=')) {
      const ok = toBool(evalNode(n, vars));
      const mark = ok ? '✓' : '○';
      if (n.left.kind === 'ident' && n.right.kind === 'number') {
        const cur = evalNode(n.left, vars);
        parts.push(`${mark} ${n.left.name} ${fmtVal(cur)} ${n.op} ${n.right.value}`);
        return;
      }
      if (n.left.kind === 'ident' && n.right.kind === 'ident') {
        const lv = evalNode(n.left, vars);
        const rv = evalNode(n.right, vars);
        parts.push(`${mark} ${n.left.name} (${fmtVal(lv)}) ${n.op} ${n.right.name} (${fmtVal(rv)})`);
        return;
      }
    }
  }

  collect(ast);
  return parts.length > 0 ? parts.join(' · ') : 'Awaiting live threshold…';
}
