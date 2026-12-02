import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { SvgDiagramSpec } from '../types';

interface EconomicsDiagramProps {
  spec: SvgDiagramSpec;
  revealed?: boolean;
}

const NEUTRAL_DIAGRAM_TITLES: Record<SvgDiagramSpec['type'], string> = {
  'sd-shift': 'Market Equilibrium Diagram',
  'price-ceiling': 'Market Diagram · Regulated Ceiling (Pmax)',
  'price-floor': 'Market Diagram · Regulated Floor (Pmin)',
  monopoly: 'Imperfect Competition Diagram',
  'perfect-competition': 'Competitive Market Firm Diagram',
  elasticity: 'Market Demand Curves',
  indifference: 'Consumer Choice Diagram',
  production: 'Production Function Diagram',
};

const SPOILER_TITLE_PATTERN =
  /shift|left|right|increase|decrease|shortage|surplus|dwl|deadweight|↑|↓|→|s₁|s₂|d₁|d₂|s1|s2|d1|d2|p₂|q₂|p2|q2|p\*|q\*|profit|loss|binding|optimum|tangent|mrs|mr\s*=|p\s*=|elastic|inelastic|diminishing|pivot/i;

function getDisplayTitle(spec: SvgDiagramSpec, revealed: boolean): string {
  if (revealed) return spec.title;
  if (
    spec.type === 'sd-shift' ||
    spec.type === 'price-ceiling' ||
    spec.type === 'price-floor' ||
    SPOILER_TITLE_PATTERN.test(spec.title)
  ) {
    return NEUTRAL_DIAGRAM_TITLES[spec.type] ?? 'Market Diagram';
  }
  return spec.title || 'Market Diagram';
}

const DiagramSvg: React.FC<{
  spec: SvgDiagramSpec;
  revealed: boolean;
  displayTitle: string;
  large?: boolean;
}> = ({ spec, revealed, displayTitle, large }) => {
  const shift = spec.curveShift ?? 'none';

  return (
    <svg
      viewBox="0 0 360 225"
      className={`w-full h-auto select-none ${large ? 'max-h-[70vh]' : 'max-h-[240px]'}`}
      role="img"
      aria-label={displayTitle}
    >
      {/* Subtle coordinate grid */}
      <g className="stroke-paper-border" strokeWidth="0.7" strokeDasharray="3 3" opacity="0.65">
        <line x1="48" y1="60" x2="330" y2="60" />
        <line x1="48" y1="110" x2="330" y2="110" />
        <line x1="48" y1="160" x2="330" y2="160" />
        <line x1="120" y1="22" x2="120" y2="192" />
        <line x1="190" y1="22" x2="190" y2="192" />
        <line x1="260" y1="22" x2="260" y2="192" />
      </g>

      {/* Axes */}
      <g className="stroke-ink" strokeWidth="1.8" strokeLinecap="round">
        <line x1="48" y1="192" x2="48" y2="20" />
        <line x1="48" y1="192" x2="335" y2="192" />
        {/* Arrowheads */}
        <polyline points="44,27 48,19 52,27" fill="none" />
        <polyline points="328,188 336,192 328,196" fill="none" />
      </g>

      {/* Axis labels */}
      <text x="30" y="28" className="fill-ink font-mono text-[12px] font-semibold">
        {spec.type === 'indifference' ? 'Good Y' : spec.type === 'production' ? 'Q / MP' : 'P'}
      </text>
      <text x="320" y="210" className="fill-ink font-mono text-[12px] font-semibold">
        {spec.type === 'indifference' ? 'Good X' : spec.type === 'production' ? 'L' : 'Q'}
      </text>

      {/* 1. Supply & Demand Shift */}
      {spec.type === 'sd-shift' && (
        <g>
          {/* Baseline D and S */}
          <line x1="82" y1="45" x2="295" y2="175" stroke="#1D4ED8" strokeWidth="2.4" />
          <text x="299" y="177" fill="#1D4ED8" className="font-mono text-[11px] font-bold">
            {revealed && (shift === 'demand-right' || shift === 'demand-left') ? 'D₁' : 'D'}
          </text>

          <line x1="82" y1="175" x2="295" y2="45" stroke="#146C53" strokeWidth="2.4" />
          <text x="299" y="47" fill="#146C53" className="font-mono text-[11px] font-bold">
            {revealed && (shift === 'supply-right' || shift === 'supply-left') ? 'S₁' : 'S'}
          </text>

          {/* Initial equilibrium E1 */}
          <circle cx="188" cy="110" r="4" className="fill-ink" />
          <text x="195" y="106" className="fill-ink font-mono text-[10px] font-semibold">
            E₁
          </text>
          <line
            x1="48"
            y1="110"
            x2="188"
            y2="110"
            className="stroke-ink-faint"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <line
            x1="188"
            y1="110"
            x2="188"
            y2="192"
            className="stroke-ink-faint"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <text x="26" y="114" className="fill-ink-muted font-mono text-[10px]">
            P₁
          </text>
          <text x="182" y="207" className="fill-ink-muted font-mono text-[10px]">
            Q₁
          </text>

          {/* Shifted Curves & Equilibrium E2 — revealed ONLY after answering */}
          {revealed && shift === 'supply-left' && (
            <>
              <line x1="62" y1="145" x2="255" y2="28" stroke="#D97706" strokeWidth="2.6" />
              <text x="259" y="32" fill="#D97706" className="font-mono text-[11px] font-bold">
                S₂
              </text>
              <circle cx="161" cy="93" r="4.5" fill="#D97706" />
              <text x="148" y="84" fill="#D97706" className="font-mono text-[10px] font-bold">
                E₂
              </text>
              <line
                x1="48"
                y1="93"
                x2="161"
                y2="93"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <line
                x1="161"
                y1="93"
                x2="161"
                y2="192"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <text x="24" y="96" fill="#D97706" className="font-mono text-[10px] font-bold">
                P₂↑
              </text>
              <text x="151" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Q₂↓
              </text>
              <path d="M 244 68 L 214 55" stroke="#D97706" strokeWidth="1.8" />
              <polygon points="212,54 220,53 217,60" fill="#D97706" />
            </>
          )}

          {revealed && shift === 'supply-right' && (
            <>
              <line x1="115" y1="184" x2="315" y2="62" stroke="#D97706" strokeWidth="2.6" />
              <text x="318" y="65" fill="#D97706" className="font-mono text-[11px] font-bold">
                S₂
              </text>
              <circle cx="212" cy="125" r="4.5" fill="#D97706" />
              <text x="219" y="135" fill="#D97706" className="font-mono text-[10px] font-bold">
                E₂
              </text>
              <line
                x1="48"
                y1="125"
                x2="212"
                y2="125"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <line
                x1="212"
                y1="125"
                x2="212"
                y2="192"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <text x="24" y="129" fill="#D97706" className="font-mono text-[10px] font-bold">
                P₂↓
              </text>
              <text x="206" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Q₂↑
              </text>
              <path d="M 225 88 L 254 100" stroke="#D97706" strokeWidth="1.8" />
              <polygon points="256,101 248,102 251,95" fill="#D97706" />
            </>
          )}

          {revealed && shift === 'demand-right' && (
            <>
              <line x1="120" y1="36" x2="320" y2="160" stroke="#D97706" strokeWidth="2.6" />
              <text x="322" y="164" fill="#D97706" className="font-mono text-[11px] font-bold">
                D₂
              </text>
              <circle cx="213" cy="95" r="4.5" fill="#D97706" />
              <text x="220" y="92" fill="#D97706" className="font-mono text-[10px] font-bold">
                E₂
              </text>
              <line
                x1="48"
                y1="95"
                x2="213"
                y2="95"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <line
                x1="213"
                y1="95"
                x2="213"
                y2="192"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <text x="24" y="98" fill="#D97706" className="font-mono text-[10px] font-bold">
                P₂↑
              </text>
              <text x="208" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Q₂↑
              </text>
              <path d="M 244 143 L 274 132" stroke="#D97706" strokeWidth="1.8" />
              <polygon points="276,131 268,130 271,137" fill="#D97706" />
            </>
          )}

          {revealed && shift === 'demand-left' && (
            <>
              <line x1="65" y1="68" x2="262" y2="186" stroke="#D97706" strokeWidth="2.6" />
              <text x="265" y="188" fill="#D97706" className="font-mono text-[11px] font-bold">
                D₂
              </text>
              <circle cx="162" cy="126" r="4.5" fill="#D97706" />
              <text x="148" y="137" fill="#D97706" className="font-mono text-[10px] font-bold">
                E₂
              </text>
              <line
                x1="48"
                y1="126"
                x2="162"
                y2="126"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <line
                x1="162"
                y1="126"
                x2="162"
                y2="192"
                stroke="#D97706"
                strokeDasharray="3 2"
                strokeWidth="1.3"
              />
              <text x="24" y="130" fill="#D97706" className="font-mono text-[10px] font-bold">
                P₂↓
              </text>
              <text x="154" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Q₂↓
              </text>
              <path d="M 244 144 L 216 156" stroke="#D97706" strokeWidth="1.8" />
              <polygon points="214,157 222,158 219,151" fill="#D97706" />
            </>
          )}
        </g>
      )}

      {/* 2. Binding Price Ceiling */}
      {spec.type === 'price-ceiling' && (
        <g>
          {revealed && (
            <>
              <polygon points="142,82 142,138 188,110" fill="#EF4444" fillOpacity="0.22" />
              <text x="147" y="114" fill="#DC2626" className="font-mono text-[10px] font-bold">
                DWL
              </text>
            </>
          )}

          <line x1="82" y1="45" x2="295" y2="175" stroke="#1D4ED8" strokeWidth="2.4" />
          <text x="299" y="177" fill="#1D4ED8" className="font-mono text-[11px] font-bold">
            D
          </text>
          <line x1="82" y1="175" x2="295" y2="45" stroke="#146C53" strokeWidth="2.4" />
          <text x="299" y="47" fill="#146C53" className="font-mono text-[11px] font-bold">
            S
          </text>

          {/* Equilibrium P* */}
          <circle cx="188" cy="110" r="3.5" className="fill-ink" />
          <line
            x1="48"
            y1="110"
            x2="188"
            y2="110"
            className="stroke-ink-faint"
            strokeDasharray="3 3"
            strokeWidth="1.1"
          />
          <text x="26" y="113" className="fill-ink-muted font-mono text-[10px]">
            P*
          </text>

          {/* Ceiling Line Pmax */}
          <line
            x1="48"
            y1="138"
            x2="315"
            y2="138"
            stroke="#DC2626"
            strokeWidth="2.2"
            strokeDasharray="6 3"
          />
          <text x="14" y="142" fill="#DC2626" className="font-mono text-[10px] font-bold">
            Pmax
          </text>

          {/* Qs, Qd & Shortage spoiler labels — revealed ONLY after answering */}
          {revealed && (
            <>
              <line
                x1="142"
                y1="138"
                x2="142"
                y2="192"
                stroke="#DC2626"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />
              <line
                x1="234"
                y1="138"
                x2="234"
                y2="192"
                stroke="#DC2626"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />
              <text x="135" y="207" fill="#DC2626" className="font-mono text-[10px] font-bold">
                Qs
              </text>
              <text x="228" y="207" fill="#DC2626" className="font-mono text-[10px] font-bold">
                Qd
              </text>
              <line x1="145" y1="152" x2="231" y2="152" stroke="#DC2626" strokeWidth="1.6" />
              <text x="163" y="166" fill="#DC2626" className="font-mono text-[10px] font-bold">
                Shortage
              </text>
            </>
          )}
        </g>
      )}

      {/* 3. Binding Price Floor */}
      {spec.type === 'price-floor' && (
        <g>
          {revealed && (
            <>
              <polygon points="142,82 142,138 188,110" fill="#EF4444" fillOpacity="0.22" />
              <text x="147" y="114" fill="#DC2626" className="font-mono text-[10px] font-bold">
                DWL
              </text>
            </>
          )}

          <line x1="82" y1="45" x2="295" y2="175" stroke="#1D4ED8" strokeWidth="2.4" />
          <text x="299" y="177" fill="#1D4ED8" className="font-mono text-[11px] font-bold">
            D
          </text>
          <line x1="82" y1="175" x2="295" y2="45" stroke="#146C53" strokeWidth="2.4" />
          <text x="299" y="47" fill="#146C53" className="font-mono text-[11px] font-bold">
            S
          </text>

          {/* Equilibrium P* */}
          <circle cx="188" cy="110" r="3.5" className="fill-ink" />
          <line
            x1="48"
            y1="110"
            x2="188"
            y2="110"
            className="stroke-ink-faint"
            strokeDasharray="3 3"
            strokeWidth="1.1"
          />
          <text x="26" y="113" className="fill-ink-muted font-mono text-[10px]">
            P*
          </text>

          {/* Floor Line Pmin */}
          <line
            x1="48"
            y1="82"
            x2="315"
            y2="82"
            stroke="#D97706"
            strokeWidth="2.2"
            strokeDasharray="6 3"
          />
          <text x="14" y="86" fill="#D97706" className="font-mono text-[10px] font-bold">
            Pmin
          </text>

          {/* Qd, Qs & Surplus spoiler labels — revealed ONLY after answering */}
          {revealed && (
            <>
              <line
                x1="142"
                y1="82"
                x2="142"
                y2="192"
                stroke="#D97706"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />
              <line
                x1="234"
                y1="82"
                x2="234"
                y2="192"
                stroke="#D97706"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />
              <text x="135" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Qd
              </text>
              <text x="228" y="207" fill="#D97706" className="font-mono text-[10px] font-bold">
                Qs
              </text>
              <line x1="145" y1="68" x2="231" y2="68" stroke="#D97706" strokeWidth="1.6" />
              <text x="166" y="62" fill="#D97706" className="font-mono text-[10px] font-bold">
                Surplus
              </text>
            </>
          )}
        </g>
      )}

      {/* 4. Monopoly (MR = MC, Pm > MC) */}
      {spec.type === 'monopoly' && (
        <g>
          {revealed && (
            <>
              <rect x="48" y="80" width="114" height="36" fill="#146C53" fillOpacity="0.16" />
              <text x="82" y="102" fill="#146C53" className="font-mono text-[10px] font-bold">
                Profit
              </text>
            </>
          )}

          {/* Demand & MR */}
          <line x1="68" y1="36" x2="310" y2="178" stroke="#1D4ED8" strokeWidth="2.3" />
          <text x="313" y="180" fill="#1D4ED8" className="font-mono text-[11px] font-bold">
            D=AR
          </text>

          <line
            x1="68"
            y1="36"
            x2="205"
            y2="188"
            stroke="#6366F1"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          <text x="208" y="187" fill="#6366F1" className="font-mono text-[11px] font-bold">
            MR
          </text>

          {/* MC curve */}
          <path d="M 78 165 Q 150 155 245 48" fill="none" stroke="#8B2635" strokeWidth="2.4" />
          <text x="250" y="50" fill="#8B2635" className="font-mono text-[11px] font-bold">
            MC
          </text>

          {/* ATC curve */}
          <path d="M 85 112 Q 162 132 275 88" fill="none" stroke="#D97706" strokeWidth="2" />
          <text x="279" y="90" fill="#D97706" className="font-mono text-[11px] font-bold">
            ATC
          </text>

          {/* MR = MC intersection -> Q*, Pm revealed after answer */}
          {revealed && (
            <>
              <circle cx="162" cy="138" r="4" fill="#8B2635" />
              <line
                x1="162"
                y1="80"
                x2="162"
                y2="192"
                className="stroke-ink"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
              <circle cx="162" cy="80" r="4" fill="#1D4ED8" />
              <line
                x1="48"
                y1="80"
                x2="162"
                y2="80"
                stroke="#1D4ED8"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
              <text x="24" y="84" fill="#1D4ED8" className="font-mono text-[10px] font-bold">
                Pm
              </text>
              <text x="155" y="207" className="fill-ink font-mono text-[10px] font-bold">
                Q*
              </text>
              <text
                x="170"
                y="142"
                fill="#8B2635"
                className="font-mono text-[9.5px] font-semibold"
              >
                MR=MC
              </text>
            </>
          )}
        </g>
      )}

      {/* 5. Perfect Competition */}
      {spec.type === 'perfect-competition' && (
        <g>
          <line x1="48" y1="102" x2="320" y2="102" stroke="#1D4ED8" strokeWidth="2.4" />
          <text x="242" y="95" fill="#1D4ED8" className="font-mono text-[10.5px] font-bold">
            {revealed ? 'P = MR = AR' : 'd'}
          </text>
          <path d="M 85 170 Q 155 152 245 40" fill="none" stroke="#8B2635" strokeWidth="2.4" />
          <text x="250" y="42" fill="#8B2635" className="font-mono text-[11px] font-bold">
            MC
          </text>
          <path d="M 90 88 Q 180 132 285 82" fill="none" stroke="#146C53" strokeWidth="2.1" />
          <text x="288" y="85" fill="#146C53" className="font-mono text-[11px] font-bold">
            ATC
          </text>
          <text x="24" y="106" fill="#1D4ED8" className="font-mono text-[10px] font-bold">
            P*
          </text>
          {revealed && (
            <>
              <circle cx="195" cy="102" r="4" className="fill-ink" />
              <line
                x1="195"
                y1="102"
                x2="195"
                y2="192"
                className="stroke-ink"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
              <text x="188" y="207" className="fill-ink font-mono text-[10px] font-bold">
                Q*
              </text>
            </>
          )}
        </g>
      )}

      {/* 6. Elasticity comparison */}
      {spec.type === 'elasticity' && (
        <g>
          <line x1="130" y1="32" x2="195" y2="184" stroke="#8B2635" strokeWidth="2.5" />
          <text x="120" y="28" fill="#8B2635" className="font-mono text-[10.5px] font-bold">
            {revealed ? 'Inelastic (|Ed| < 1)' : 'D_A'}
          </text>
          <line x1="70" y1="86" x2="310" y2="146" stroke="#1D4ED8" strokeWidth="2.5" />
          <text x="218" y="164" fill="#1D4ED8" className="font-mono text-[10.5px] font-bold">
            {revealed ? 'Elastic (|Ed| > 1)' : 'D_B'}
          </text>
          <circle cx="163" cy="109" r="4" className="fill-ink" />
        </g>
      )}

      {/* 7. Indifference Curve & Budget Constraint */}
      {spec.type === 'indifference' && (
        <g>
          <line
            x1="48"
            y1="54"
            x2="290"
            y2="192"
            stroke="#1A1917"
            className="stroke-ink"
            strokeWidth="2.1"
          />
          <text x="258" y="185" className="fill-ink font-mono text-[10px] font-bold">
            Budget
          </text>
          <path d="M 92 38 Q 145 140 295 150" fill="none" stroke="#1D4ED8" strokeWidth="2.4" />
          <text x="298" y="152" fill="#1D4ED8" className="font-mono text-[10.5px] font-bold">
            IC₂
          </text>
          <path
            d="M 75 72 Q 115 152 240 168"
            fill="none"
            stroke="#146C53"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
          <text x="244" y="170" fill="#146C53" className="font-mono text-[10px] font-bold">
            IC₁
          </text>
          <circle cx="168" cy="122" r="4.5" fill="#D97706" />
          {revealed && (
            <text x="176" y="116" fill="#D97706" className="font-mono text-[10px] font-bold">
              Optimum (MRS = Px/Py)
            </text>
          )}
        </g>
      )}

      {/* 8. Production Function (TP / MP) */}
      {spec.type === 'production' && (
        <g>
          <path
            d="M 48 192 C 115 170, 145 65, 230 56 C 270 52, 300 66, 325 84"
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.5"
          />
          <text x="292" y="54" fill="#1D4ED8" className="font-mono text-[10.5px] font-bold">
            TP(L)
          </text>
          <path
            d="M 48 192 Q 130 95 190 132 T 290 192"
            fill="none"
            stroke="#146C53"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          <text x="200" y="148" fill="#146C53" className="font-mono text-[10.5px] font-bold">
            MP(L)
          </text>
          {revealed && (
            <>
              <line
                x1="230"
                y1="56"
                x2="230"
                y2="192"
                className="stroke-ink-faint"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              <text x="210" y="207" className="fill-ink-muted font-mono text-[9.5px]">
                MP = 0
              </text>
            </>
          )}
        </g>
      )}
    </svg>
  );
};

export const EconomicsDiagram: React.FC<EconomicsDiagramProps> = ({
  spec,
  revealed = false,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const displayTitle = getDisplayTitle(spec, revealed);

  return (
    <>
      <div className="my-4 rounded-xl border border-paper-border bg-paper-subtle/50 p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold tracking-wide text-ink">{displayTitle}</span>
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-paper-card hover:text-ink transition-colors"
            title="Zoom diagram"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Zoom</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="block w-full rounded-lg bg-paper-card p-2 border border-paper-border/70 cursor-zoom-in"
        >
          <DiagramSvg spec={spec} revealed={revealed} displayTitle={displayTitle} />
        </button>
        {revealed && spec.caption && (
          <p className="mt-2 text-xs leading-relaxed text-ink-muted animate-fade-scale">
            {spec.caption}
          </p>
        )}
      </div>

      {/* Tap-to-Zoom Lightbox Modal */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setZoomed(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-paper-border bg-paper-card p-4 sm:p-6 shadow-popover animate-fade-scale"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <h4 className="font-editorial text-lg font-semibold text-ink">{displayTitle}</h4>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-paper-subtle text-ink hover:bg-paper-border"
                aria-label="Close diagram"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl bg-paper p-3 border border-paper-border">
              <DiagramSvg spec={spec} revealed={revealed} displayTitle={displayTitle} large />
            </div>
            {revealed && spec.caption && (
              <p className="mt-3 text-sm text-ink-muted leading-relaxed">{spec.caption}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
};
