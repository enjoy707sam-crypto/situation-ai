import { ExternalLink, FileCheck2, HelpCircle, Sparkles } from 'lucide-react';
import type { SituationAnalysisResult } from '../types/situation';
import { RiskIndicator } from './RiskBadge';

interface SituationIntelligenceViewProps {
  report: SituationAnalysisResult;
}

export function SituationIntelligenceView({ report }: SituationIntelligenceViewProps) {
  const q = report.eightQuestions;
  const epistemic = report.epistemicBreakdown;

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8B5C7]">
              <span className="text-[#00D4FF] font-medium">{report.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(report.createdAt).toLocaleString()}
              </span>
              {report.location.formattedAddress && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{report.location.formattedAddress}</span>
                </>
              )}
            </div>
            <h2 className="text-xl font-bold text-[#F5F8FF] text-balance">{report.title}</h2>
          </div>
          <RiskIndicator level={report.dangerPrediction.riskLevel} size="lg" />
        </div>
        <p className="text-sm text-[#A8B5C7] leading-relaxed">{report.overviewSummary}</p>
      </section>

      {/* Core 8 Situation Intelligence Questions */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6">
        <div className="pb-4 border-b border-[#1E334F]">
          <h3 className="text-base font-semibold text-[#F5F8FF]">
            8-Point Situation Intelligence Breakdown
          </h3>
          <p className="text-sm text-[#A8B5C7] mt-0.5">
            Structured analyst evaluation covering causation, active conditions, exposure, and protective guidance.
          </p>
        </div>

        <div className="divide-y divide-[#1E334F]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-5">
            <div>
              <h4 className="text-xs font-semibold text-[#00D4FF]">1. What is happening?</h4>
              <p className="text-sm text-[#F5F8FF]/90 leading-relaxed mt-1.5">{q.whatIsHappening}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#00D4FF]">2. Why might it be happening?</h4>
              <p className="text-sm text-[#F5F8FF]/90 leading-relaxed mt-1.5">{q.whyMightItBeHappening}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-5">
            <div>
              <h4 className="text-xs font-semibold text-[#A8B5C7]">3. What conditions are present?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.conditionsPresent.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#00D4FF] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#FF8A32]">4. What are the possible dangers?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.possibleDangers.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#FF8A32] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#FFC247]">5. Who or what could be affected?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.whoOrWhatAffected.map((item, idx) => (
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5">
            <div>
              <h4 className="text-xs font-semibold text-[#00C878]">6. What should people do?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.whatToDo.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#00C878] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#FF3B4A]">7. What should people avoid?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.whatToAvoid.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#FF3B4A] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#A8B5C7]">8. What additional info is needed?</h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#F5F8FF]/90">
                {q.additionalInfoNeeded.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#A8B5C7] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Epistemic Separation: Verified Facts vs Assumptions vs AI Predictions */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-[#1E334F]">
          <h3 className="text-base font-semibold text-[#F5F8FF]">
            Evidence Classification: Verified Facts, Assumptions & AI Predictions
          </h3>
          <p className="text-sm text-[#A8B5C7] mt-0.5">
            SITUATION AI separates directly verified evidence from analytical assumptions and probabilistic forward projections.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Verified Facts */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00C878]">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>Verified Facts</span>
            </div>
            <div className="divide-y divide-[#1E334F] bg-[#0D1B2A] border border-[#1E334F] rounded-lg">
              {epistemic.verifiedFacts.map((fact, idx) => (
                <div key={idx} className="p-3.5 space-y-1">
                  <p className="text-sm text-[#F5F8FF]/95 leading-snug">{fact.statement}</p>
                  <p className="text-xs text-[#A8B5C7]">Source: {fact.source}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Assumptions */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FFC247]">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>Working Assumptions</span>
            </div>
            <div className="divide-y divide-[#1E334F] bg-[#0D1B2A] border border-[#1E334F] rounded-lg">
              {epistemic.assumptions.map((item, idx) => (
                <div key={idx} className="p-3.5 space-y-1">
                  <p className="text-sm text-[#F5F8FF]/95 leading-snug">{item.statement}</p>
                  <p className="text-xs text-[#A8B5C7]">Rationale: {item.rationale}</p>
                </div>
              ))}
            </div>
          </div>

          {/* AI Predictions */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00D4FF]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>AI Predictions (Not Confirmed Events)</span>
            </div>
            <div className="divide-y divide-[#1E334F] bg-[#0D1B2A] border border-[#1E334F] rounded-lg">
              {epistemic.aiPredictions.map((pred, idx) => (
                <div key={idx} className="p-3.5 space-y-1.5">
                  <p className="text-sm text-[#F5F8FF] font-medium leading-snug">
                    {pred.prediction}
                  </p>
                  <p className="text-xs text-[#00D4FF]">
                    Likelihood: {pred.likelihood} · Timeframe: {pred.timeframe}
                  </p>
                  <p className="text-xs text-[#A8B5C7]">Caveat: {pred.caveat}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Grounding Sources */}
      {report.groundingSources && report.groundingSources.length > 0 && (
        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#F5F8FF]">
            Web Intelligence & Public Alert Sources
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {report.groundingSources.map((src, idx) => (
              <a
                key={idx}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 p-3 bg-[#0D1B2A] border border-[#1E334F] rounded-lg hover:border-[#168BFF] transition-colors"
              >
                <span className="text-xs font-medium text-[#F5F8FF] truncate">{src.title}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
