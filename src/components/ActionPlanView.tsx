import { useEffect, useState } from 'react';
import { Ban, CheckCircle2, Circle, Download, Lightbulb } from 'lucide-react';
import type { SituationAnalysisResult } from '../types/situation';

interface ActionPlanViewProps {
  report: SituationAnalysisResult;
  onUpdateCompletedSteps?: (reportId: string, nextSteps: number[]) => Promise<void> | void;
}

export function ActionPlanView({ report, onUpdateCompletedSteps }: ActionPlanViewProps) {
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    for (const num of report.completedSteps || []) {
      initial[num] = true;
    }
    return initial;
  });

  useEffect(() => {
    const next: Record<number, boolean> = {};
    for (const num of report.completedSteps || []) {
      next[num] = true;
    }
    setCompletedSteps(next);
  }, [report.id, report.completedSteps]);

  const toggleStep = (stepNum: number) => {
    const nextMap = { ...completedSteps, [stepNum]: !completedSteps[stepNum] };
    setCompletedSteps(nextMap);
    const nextList = Object.entries(nextMap)
      .filter(([, checked]) => checked)
      .map(([k]) => Number(k))
      .sort((a, b) => a - b);
    if (onUpdateCompletedSteps) {
      void onUpdateCompletedSteps(report.id, nextList);
    }
  };

  const handleExportBrief = () => {
    const lines = [
      `SITUATION AI — INTELLIGENCE BRIEF`,
      `Title: ${report.title}`,
      `Category: ${report.category}`,
      `Timestamp: ${new Date(report.createdAt).toLocaleString()}`,
      `Location: ${report.location.formattedAddress || `${report.location.city}, ${report.location.country}`}`,
      `Risk Level: ${report.dangerPrediction.riskLevel} (Confidence: ${report.dangerPrediction.aiConfidencePercent}%)`,
      ``,
      `OVERVIEW`,
      report.overviewSummary,
      ``,
      `WHAT TO DO`,
      ...report.eightQuestions.whatToDo.map((x, i) => `${i + 1}. ${x}`),
      ``,
      `WHAT NOT TO DO`,
      ...report.eightQuestions.whatToAvoid.map((x, i) => `${i + 1}. ${x}`),
      ``,
      `ACTION PLAN`,
      ...report.actionPlan.map(
        (s) => `${s.stepNumber}. [${s.priority} · ${s.timeframe}] ${s.action} (${s.targetAudience})`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `situation-ai-brief-${report.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* What To Do / What NOT To Do */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E334F]">
            <CheckCircle2 className="w-5 h-5 text-[#00C878] shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-[#F5F8FF]">What To Do</h3>
              <p className="text-xs text-[#A8B5C7]">Recommended protective actions for this situation</p>
            </div>
          </div>
          <ul className="space-y-3 text-sm text-[#F5F8FF]/90">
            {report.eightQuestions.whatToDo.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#00C878] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E334F]">
            <Ban className="w-5 h-5 text-[#FF3B4A] shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-[#F5F8FF]">What NOT To Do</h3>
              <p className="text-xs text-[#A8B5C7]">Hazards, behaviors, and routes to avoid</p>
            </div>
          </div>
          <ul className="space-y-3 text-sm text-[#F5F8FF]/90">
            {report.eightQuestions.whatToAvoid.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#FF3B4A] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Action Plan Checklist */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#1E334F]">
          <div>
            <h3 className="text-base font-semibold text-[#F5F8FF]">
              Prioritized Action Plan
            </h3>
            <p className="text-sm text-[#A8B5C7] mt-0.5">
              Sequenced response and mitigation steps. Click any step to mark progress.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportBrief}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#168BFF]/15 border border-[#1E334F] hover:border-[#168BFF] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span>Download Brief</span>
          </button>
        </div>

        <div className="divide-y divide-[#1E334F]">
          {report.actionPlan.map((step) => {
            const done = Boolean(completedSteps[step.stepNumber]);
            return (
              <button
                key={step.stepNumber}
                type="button"
                onClick={() => toggleStep(step.stepNumber)}
                className="w-full text-left py-4 flex items-start gap-3.5 hover:bg-[#0D1B2A]/60 px-2 rounded-lg transition-colors"
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-[#00C878] mt-0.5 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[#A8B5C7]/40 mt-0.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        done ? 'line-through text-[#A8B5C7]/60' : 'text-[#F5F8FF]'
                      }`}
                    >
                      {step.stepNumber}. {step.action}
                    </span>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        step.priority === 'Immediate'
                          ? 'text-[#FF3B4A]'
                          : step.priority === 'Short-Term'
                          ? 'text-[#FFC247]'
                          : 'text-[#A8B5C7]'
                      }`}
                    >
                      {step.priority} · {step.timeframe}
                    </span>
                  </div>
                  <p className="text-xs text-[#A8B5C7]">Target: {step.targetAudience}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Intelligent Suggestions */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E334F]">
          <Lightbulb className="w-5 h-5 text-[#00D4FF] shrink-0" />
          <div>
            <h3 className="text-base font-semibold text-[#F5F8FF]">Intelligent Suggestions</h3>
            <p className="text-xs text-[#A8B5C7]">
              Proactive recommendations tailored to local geography and conditions
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {report.intelligentSuggestions.map((sug, idx) => (
            <div key={idx} className="space-y-1.5 bg-[#0D1B2A] border border-[#1E334F] rounded-lg p-4">
              <p className="text-xs font-medium text-[#00D4FF]">{sug.category}</p>
              <h4 className="text-sm font-semibold text-[#F5F8FF]">{sug.title}</h4>
              <p className="text-sm text-[#A8B5C7] leading-relaxed">{sug.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
