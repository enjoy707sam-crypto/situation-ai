import { Activity, AlertTriangle, History, ShieldAlert } from 'lucide-react';
import type { SituationAnalysisResult } from '../types/situation';
import { RiskIndicator } from './RiskBadge';

interface DangerPredictionViewProps {
  report: SituationAnalysisResult;
}

export function DangerPredictionView({ report }: DangerPredictionViewProps) {
  const dp = report.dangerPrediction;

  return (
    <div className="space-y-6">
      {/* Primary Classification & Confidence Header */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#1E334F]">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#00D4FF]">Danger Prediction Assessment</p>
            <div className="flex flex-wrap items-center gap-3">
              <RiskIndicator level={dp.riskLevel} size="lg" />
              <span className="text-sm text-[#F5F8FF]/90 font-medium">
                {dp.classificationDefinition}
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-[#A8B5C7]">AI Confidence Level</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#F5F8FF] mt-0.5">
              {dp.aiConfidencePercent}%{' '}
              <span className="text-sm font-sans font-semibold text-[#00D4FF]">
                ({dp.aiConfidenceLabel})
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-2">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">Risk Description</h3>
            <p className="text-sm text-[#F5F8FF]/90 leading-relaxed">{dp.riskDescription}</p>
          </div>
          <div className="lg:col-span-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">Confidence Rationale</h3>
            <p className="text-sm text-[#A8B5C7] leading-relaxed">{dp.confidenceRationale}</p>
          </div>
        </div>

        <p className="text-xs text-[#A8B5C7] pt-3 border-t border-[#1E334F]">
          Analytical Notice: Risk classifications and projected consequences are probabilistic assessments derived from available evidence and must not be treated as confirmed future events.
        </p>
      </section>

      {/* Supporting Evidence, Consequences, Precautions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
            <Activity className="w-4 h-4 text-[#00D4FF] shrink-0" />
            <span>Supporting Evidence</span>
          </div>
          <ul className="space-y-2.5 text-sm text-[#F5F8FF]/90">
            {dp.supportingEvidence.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-xs text-[#00D4FF] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
            <AlertTriangle className="w-4 h-4 text-[#FF8A32] shrink-0" />
            <span>Possible Consequences</span>
          </div>
          <ul className="space-y-2.5 text-sm text-[#F5F8FF]/90">
            {dp.possibleConsequences.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-xs text-[#FF8A32] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
            <ShieldAlert className="w-4 h-4 text-[#00C878] shrink-0" />
            <span>Recommended Precautions</span>
          </div>
          <ul className="space-y-2.5 text-sm text-[#F5F8FF]/90">
            {dp.recommendedPrecautions.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-xs text-[#00C878] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Historical Comparison & Unusual Changes */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-[#1E334F]">
          <div className="space-y-2 pb-4 lg:pb-0 lg:pr-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
              <History className="w-4 h-4 text-[#00D4FF] shrink-0" />
              <span>Current vs. Historical Comparison</span>
            </div>
            <p className="text-sm text-[#A8B5C7] leading-relaxed">{dp.historicalComparison}</p>
          </div>

          <div className="space-y-2 pt-4 lg:pt-0 lg:pl-6">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">
              Unusual Changes & Escalation Indicators
            </h3>
            <ul className="space-y-2 text-sm text-[#F5F8FF]/90">
              {dp.unusualChangesDetected.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-xs text-[#FFC247] mt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
