import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { RiskLevel, SituationAnalysisResult } from '../types/situation';
import { RiskIndicator } from './RiskBadge';

interface HistoryViewProps {
  reports: SituationAnalysisResult[];
  activeReportId: string | null;
  onSelectReport: (report: SituationAnalysisResult) => void;
  onDeleteReport: (id: string) => Promise<void>;
  onStartNew: () => void;
}

export function HistoryView({
  reports,
  activeReportId,
  onSelectReport,
  onDeleteReport,
  onStartNew,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (riskFilter !== 'ALL' && r.dangerPrediction.riskLevel !== riskFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        r.title,
        r.category,
        r.location.city,
        r.location.state,
        r.location.country,
        r.location.area,
        r.location.formattedAddress,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [reports, query, riskFilter]);

  return (
    <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1E334F]">
        <div>
          <h2 className="text-base font-semibold text-[#F5F8FF]">
            Situation History & Recent Reports
          </h2>
          <p className="text-sm text-[#A8B5C7] mt-0.5">
            Logged intelligence reports used for historical comparison and anomaly detection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#A8B5C7] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, category, or title..."
              className="pl-9 pr-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF] w-60"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0D1B2A] border border-[#1E334F] rounded-lg">
            {(['ALL', 'HIGH RISK', 'MEDIUM RISK', 'LOW RISK'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  riskFilter === level
                    ? 'bg-[#168BFF] text-[#F5F8FF]'
                    : 'text-[#A8B5C7] hover:text-[#F5F8FF]'
                }`}
              >
                {level === 'ALL' ? 'All' : level.replace(' RISK', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F5F8FF]">No situation reports recorded yet.</p>
          <p className="text-sm text-[#A8B5C7] max-w-md mx-auto">
            Run your first situation analysis to populate the history archive and enable historical trend comparisons.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors"
          >
            Analyze First Situation
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#A8B5C7]">
          No reports match the current search or risk filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E334F] text-xs font-semibold text-[#A8B5C7]">
                <th className="py-2.5 pr-4">Situation</th>
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4">Risk Level</th>
                <th className="py-2.5 px-4 text-right">Confidence</th>
                <th className="py-2.5 px-4 text-right">Timestamp</th>
                <th className="py-2.5 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E334F] text-sm">
              {filtered.map((rep) => {
                const isActive = rep.id === activeReportId;
                return (
                  <tr
                    key={rep.id}
                    className={`transition-colors ${
                      isActive ? 'bg-[#168BFF]/12' : 'hover:bg-[#0D1B2A]/60'
                    }`}
                  >
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectReport(rep)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-[#F5F8FF] group-hover:text-[#00D4FF] transition-colors">
                          {rep.title}
                        </p>
                        <p className="text-xs text-[#A8B5C7] mt-0.5">{rep.category}</p>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-[#A8B5C7] text-xs">
                      {rep.location.formattedAddress ||
                        [rep.location.city, rep.location.state, rep.location.country]
                          .filter(Boolean)
                          .join(', ') ||
                        'Detected location'}
                    </td>
                    <td className="py-3 px-4">
                      <RiskIndicator level={rep.dangerPrediction.riskLevel} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F8FF]">
                      {rep.dangerPrediction.aiConfidencePercent}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#A8B5C7] whitespace-nowrap">
                      {new Date(rep.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectReport(rep)}
                          className="px-2.5 py-1 text-xs font-medium text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#168BFF]/20 border border-[#1E334F] rounded-md transition-colors whitespace-nowrap"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReport(rep.id)}
                          aria-label={`Delete ${rep.title}`}
                          className="p-1.5 text-[#A8B5C7] hover:text-[#FF3B4A] rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
