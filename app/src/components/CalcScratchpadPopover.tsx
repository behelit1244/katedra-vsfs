import React, { useMemo, useState } from 'react';
import { Calculator, Check, Columns2, Delete, X } from 'lucide-react';

interface CalcScratchpadPopoverProps {
  onInsertResult: (formatted: string) => void;
  onClose: () => void;
}

/**
 * Safe recursive-descent arithmetic parser (supports +, -, *, /, %, parentheses, decimals).
 * Zero use of eval / Function.
 */
function evaluateSafeMath(expr: string): number | null {
  const sanitized = expr
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '');
  if (!sanitized || !/^[0-9+\-*/().%]+$/.test(sanitized)) return null;

  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < sanitized.length && (sanitized[pos] === '+' || sanitized[pos] === '-')) {
      const op = sanitized[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < sanitized.length && (sanitized[pos] === '*' || sanitized[pos] === '/')) {
      const op = sanitized[pos++];
      const right = parseFactor();
      val = op === '*' ? val * right : right === 0 ? NaN : val / right;
    }
    return val;
  }

  function parseFactor(): number {
    if (sanitized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (sanitized[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    let val = NaN;
    if (sanitized[pos] === '(') {
      pos++;
      val = parseExpression();
      if (sanitized[pos] === ')') pos++;
    } else {
      const start = pos;
      while (pos < sanitized.length && /[0-9.]/.test(sanitized[pos])) pos++;
      if (start === pos) return NaN;
      val = parseFloat(sanitized.slice(start, pos));
    }
    while (pos < sanitized.length && sanitized[pos] === '%') {
      pos++;
      val = val / 100;
    }
    return val;
  }

  try {
    const result = parseExpression();
    if (pos !== sanitized.length || !Number.isFinite(result)) return null;
    return Math.round(result * 10000) / 10000;
  } catch {
    return null;
  }
}

function sumLines(raw: string): number {
  let sum = 0;
  for (const line of raw.split(/\n|;/)) {
    const match = line.replace(/,/g, '.').match(/-?\d+(\.\d+)?/);
    if (match) {
      const n = parseFloat(match[0]);
      if (Number.isFinite(n)) sum += n;
    }
  }
  return Math.round(sum * 100) / 100;
}

export const CalcScratchpadPopover: React.FC<CalcScratchpadPopoverProps> = ({
  onInsertResult,
  onClose,
}) => {
  const [tab, setTab] = useState<'calc' | 'taccount'>('calc');
  const [expr, setExpr] = useState('');
  const [debitText, setDebitText] = useState('');
  const [creditText, setCreditText] = useState('');

  const result = useMemo(() => evaluateSafeMath(expr), [expr]);
  const debitTotal = useMemo(() => sumLines(debitText), [debitText]);
  const creditTotal = useMemo(() => sumLines(creditText), [creditText]);
  const netBalance = useMemo(
    () => Math.round((debitTotal - creditTotal) * 100) / 100,
    [debitTotal, creditTotal]
  );

  const appendToken = (t: string) => setExpr((prev) => prev + t);

  const keys = ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '(', '+', ')', '%'];

  return (
    <div className="mt-3 rounded-2xl border border-paper-border bg-paper-card p-3.5 sm:p-4 shadow-editorial animate-fade-scale">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-paper-border">
        <div className="inline-flex rounded-lg bg-paper-subtle p-0.5 border border-paper-border">
          <button
            type="button"
            onClick={() => setTab('calc')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              tab === 'calc' ? 'bg-paper-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Calculator</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('taccount')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              tab === 'taccount'
                ? 'bg-paper-card text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>T-Account</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-ink-faint hover:bg-paper-subtle hover:text-ink"
          aria-label="Close calculator"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {tab === 'calc' ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              placeholder="e.g. (120000 - 20000) / 5"
              className="min-h-[40px] flex-1 rounded-xl border border-paper-border bg-paper px-3 py-1.5 font-mono text-sm text-ink focus:border-ink focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setExpr((prev) => prev.slice(0, -1))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-paper-border bg-paper text-ink-muted hover:text-ink"
              title="Backspace"
            >
              <Delete className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setExpr('')}
              className="min-h-[40px] rounded-xl border border-paper-border bg-paper px-2.5 text-xs font-mono font-semibold text-ink-muted hover:text-ink"
            >
              C
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => appendToken(k)}
                className="min-h-[36px] rounded-lg border border-paper-border bg-paper hover:bg-paper-subtle font-mono text-xs sm:text-sm font-semibold text-ink active:scale-[0.98]"
              >
                {k === '*' ? '×' : k === '/' ? '÷' : k}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="font-mono text-sm text-ink-muted">
              ={' '}
              <strong className="text-base text-ink tabular-nums">
                {result !== null ? result : '—'}
              </strong>
            </div>
            <button
              type="button"
              disabled={result === null}
              onClick={() => {
                if (result !== null) {
                  onInsertResult(String(result));
                  onClose();
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                result !== null
                  ? 'bg-ink text-paper hover:opacity-90'
                  : 'bg-paper-subtle text-ink-faint cursor-not-allowed'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Use Result</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[11px] font-mono font-semibold uppercase text-ink-muted mb-1">
                Debit (MD)
              </div>
              <textarea
                rows={3}
                value={debitText}
                onChange={(e) => setDebitText(e.target.value)}
                placeholder={'10000\n2500'}
                className="w-full rounded-xl border border-paper-border bg-paper p-2.5 font-mono text-xs text-ink focus:border-ink focus:outline-none"
              />
              <div className="mt-1 font-mono text-xs text-ink-muted tabular-nums">
                Sum: <strong className="text-ink">{debitTotal}</strong>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono font-semibold uppercase text-ink-muted mb-1">
                Credit (D)
              </div>
              <textarea
                rows={3}
                value={creditText}
                onChange={(e) => setCreditText(e.target.value)}
                placeholder={'4000\n1500'}
                className="w-full rounded-xl border border-paper-border bg-paper p-2.5 font-mono text-xs text-ink focus:border-ink focus:outline-none"
              />
              <div className="mt-1 font-mono text-xs text-ink-muted tabular-nums">
                Sum: <strong className="text-ink">{creditTotal}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-paper-border">
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Balance (MD − D):{' '}
              <strong className="text-ink">{Math.abs(netBalance)}</strong>{' '}
              {netBalance > 0 ? '(Dr)' : netBalance < 0 ? '(Cr)' : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                onInsertResult(String(Math.abs(netBalance)));
                onClose();
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-ink px-3 py-1 text-xs font-semibold text-paper hover:opacity-90"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Use Balance</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
