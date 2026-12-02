import React, { useState } from 'react';
import { CheckCircle2, Eye, HelpCircle, Layers, RotateCcw, XCircle } from 'lucide-react';
import { Question, WorkedStep } from '../types';

type ScaffoldLevel = 'worked' | 'faded' | 'solo';
type SelfGrade = 'matched' | 'partial' | 'missed';

interface WorkedStepsCardProps {
  question: Question;
  steps: WorkedStep[];
  onFlagMistake: (question: Question) => void;
}

export const WorkedStepsCard: React.FC<WorkedStepsCardProps> = ({
  question,
  steps,
  onFlagMistake,
}) => {
  const [level, setLevel] = useState<ScaffoldLevel>('faded');
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [grades, setGrades] = useState<Record<number, SelfGrade>>({});

  const isStepHiddenByDefault = (idx: number): boolean => {
    if (level === 'worked') return false;
    if (level === 'faded') return idx >= Math.ceil(steps.length / 2);
    return true;
  };

  const handleSelfGrade = (idx: number, grade: SelfGrade) => {
    setGrades((prev) => ({ ...prev, [idx]: grade }));
    if (grade === 'missed') {
      onFlagMistake(question);
    }
  };

  return (
    <div className="my-4 rounded-xl border border-paper-border bg-paper-subtle/60 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-paper-border">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-ink-muted" />
          <span className="text-xs font-semibold uppercase tracking-wider text-ink">
            Step-by-Step Walkthrough (Worked → Faded → Solo)
          </span>
        </div>
        <div className="inline-flex rounded-lg bg-paper-card p-0.5 border border-paper-border self-start">
          {(
            [
              { id: 'worked', label: 'Worked' },
              { id: 'faded', label: 'Faded' },
              { id: 'solo', label: 'Solo' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLevel(tab.id);
                setRevealed({});
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                level === tab.id
                  ? 'bg-ink text-paper'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-3">
        {steps.map((step, idx) => {
          const hidden = isStepHiddenByDefault(idx) && !revealed[idx];
          const stepGrade = grades[idx];

          return (
            <div
              key={idx}
              className="rounded-lg border border-paper-border bg-paper-card p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">{step.stepTitle}</span>
                {hidden && (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Your Turn
                  </span>
                )}
              </div>

              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{step.prompt}</p>

              {hidden ? (
                <div className="mt-2.5 space-y-2">
                  <textarea
                    rows={2}
                    value={drafts[idx] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    placeholder="Optional scratchpad — jot down your reasoning or calculation (graded by meaning, not exact wording)..."
                    className="w-full rounded-lg border border-paper-border bg-paper px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => ({ ...prev, [idx]: true }))}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-paper-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-border/70 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Reveal model step</span>
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs leading-relaxed text-ink">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Model step:{' '}
                    </span>
                    {step.solution}
                  </div>

                  {/* Self-grade by meaning (NEVER exact string comparison!) */}
                  {isStepHiddenByDefault(idx) && (
                    <div className="pt-1">
                      <p className="text-[11px] text-ink-faint mb-1.5">
                        Self-grade by meaning (just like an exam rubric):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSelfGrade(idx, 'matched')}
                          className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            stepGrade === 'matched'
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-paper-border bg-paper text-ink hover:border-emerald-500/60'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Matched in meaning (Correct)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelfGrade(idx, 'partial')}
                          className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            stepGrade === 'partial'
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-paper-border bg-paper text-ink hover:border-amber-500/60'
                          }`}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Partially right (Review again)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelfGrade(idx, 'missed')}
                          className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            stepGrade === 'missed'
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-paper-border bg-paper text-ink hover:border-rose-500/60'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Didn&apos;t know (Send to Mistakes)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
        <HelpCircle className="h-3.5 w-3.5 shrink-0" />
        <span>
          Open steps are self-graded by meaning rather than exact string matching (Renkl, 2014).
        </span>
      </p>
    </div>
  );
};
