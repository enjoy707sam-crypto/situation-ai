import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  Lightbulb,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AreaTelemetry, LocationSafetyStatus, SituationAnalysisResult } from '../types/situation';
import { AreaMapPanel } from './AreaMapPanel';
import { RiskIndicator } from './RiskBadge';

export type DashboardTab =
  | 'overview'
  | 'intelligence'
  | 'danger'
  | 'area'
  | 'actions'
  | 'history';

interface OverviewViewProps {
  activeReport: SituationAnalysisResult;
  reports: SituationAnalysisResult[];
  telemetry: AreaTelemetry | null;
  onNavigateTab: (tab: DashboardTab) => void;
  onSelectReport: (report: SituationAnalysisResult) => void;
  onDetectLocation: () => Promise<void>;
  isDetectingLocation: boolean;
}

function SafetyVerdictBadge({ status }: { status: LocationSafetyStatus }) {
  if (status === 'UNSAFE — IMMEDIATE CAUTION') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FF3B4A] bg-[#FF3B4A]/12 border border-[#FF3B4A]/35 rounded-md whitespace-nowrap shrink-0">
        <AlertOctagon className="w-4 h-4 text-[#FF3B4A] shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  if (status === 'POTENTIALLY UNSAFE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FFC247] bg-[#FFC247]/12 border border-[#FFC247]/35 rounded-md whitespace-nowrap shrink-0">
        <AlertTriangle className="w-4 h-4 text-[#FFC247] shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#00C878] bg-[#00C878]/12 border border-[#00C878]/35 rounded-md whitespace-nowrap shrink-0">
      <ShieldCheck className="w-4 h-4 text-[#00C878] shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function OverviewView({
  activeReport,
  reports,
  telemetry,
  onNavigateTab,
  onSelectReport,
  onDetectLocation,
  isDetectingLocation,
}: OverviewViewProps) {
  const dp = activeReport.dangerPrediction;
  const q = activeReport.eightQuestions;
  const effTelemetry = activeReport.areaTelemetry || telemetry;
  const saferPlaces = activeReport.recommendedSaferLocations || [];

  const mapCenter =
    activeReport.location.latitude !== null && activeReport.location.longitude !== null
      ? { lat: activeReport.location.latitude, lng: activeReport.location.longitude }
      : effTelemetry?.geocoded
      ? { lat: effTelemetry.geocoded.lat, lng: effTelemetry.geocoded.lng }
      : null;

  return (
    <div className="space-y-6">
      {/* Row 1: Real-Time Location Safety Verdict + Danger Prediction Snapshot */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-8 bg-[#13243A] border border-[#1E334F] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8B5C7]">
                <span className="font-medium text-[#F5F8FF]">{activeReport.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {new Date(activeReport.createdAt).toLocaleString()}
                </span>
                {activeReport.location.detectedViaGps && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#00C878] font-medium">Live Location Detected</span>
                  </>
                )}
              </div>
              <SafetyVerdictBadge status={activeReport.safetyStatus} />
            </div>

            <h2 className="text-xl font-bold text-[#F5F8FF] text-balance">
              {activeReport.title}
            </h2>

            <p className="text-sm text-[#F5F8FF]/95 font-medium leading-relaxed">
              {activeReport.locationSafetySummary}
            </p>

            <p className="text-sm text-[#A8B5C7] leading-relaxed">
              {activeReport.overviewSummary}
            </p>
          </div>

          <div className="pt-4 border-t border-[#1E334F] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#A8B5C7]">
              <MapPin className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
              <span>
                {activeReport.location.formattedAddress ||
                  [activeReport.location.city, activeReport.location.state, activeReport.location.country]
                    .filter(Boolean)
                    .join(', ') ||
                  'Location detected'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('intelligence')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Full 8-Point Situation Analysis</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Risk Assessment Snapshot */}
        <section className="xl:col-span-4 bg-[#13243A] border border-[#1E334F] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
                <ShieldAlert className="w-4 h-4 text-[#00D4FF]" />
                <span>Danger Prediction</span>
              </span>
              <RiskIndicator level={dp.riskLevel} size="sm" />
            </div>

            <p className="text-xs font-mono tabular-nums font-semibold text-[#00D4FF]">
              AI Confidence: {dp.aiConfidencePercent}% ({dp.aiConfidenceLabel})
            </p>

            <p className="text-xs font-medium text-[#A8B5C7]">{dp.classificationDefinition}</p>
            <p className="text-sm text-[#F5F8FF]/90 leading-relaxed line-clamp-4">
              {dp.riskDescription}
            </p>
          </div>

          <div className="pt-3 border-t border-[#1E334F] flex items-center justify-between">
            <span className="text-xs text-[#A8B5C7]">
              {dp.supportingEvidence.length} evidence signals · {dp.possibleConsequences.length} consequences
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('danger')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Risk Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Row 2: Interactive Location Map & Safer Locations Nearby */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1E334F]">
          <div>
            <h3 className="text-base font-semibold text-[#F5F8FF]">
              Current Location Map & Safer Locations Nearby
            </h3>
            <p className="text-sm text-[#A8B5C7] mt-0.5">
              {activeReport.areaIntelligence.areaClassification}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('area')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap shrink-0 transition-colors"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Open Area Intelligence</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-4">
            <AreaMapPanel
              center={mapCenter}
              accuracyMeters={activeReport.location.accuracyMeters}
              activeTitle={activeReport.title}
              activeAddress={activeReport.location.formattedAddress}
              activeRiskLevel={dp.riskLevel}
              saferLocations={saferPlaces}
              historicalReports={reports.filter((r) => r.id !== activeReport.id)}
              onSelectHistoricalReport={onSelectReport}
              onDetectLocation={onDetectLocation}
              isDetectingLocation={isDetectingLocation}
              heightClass="h-[340px]"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#1E334F]">
              <div>
                <p className="text-xs text-[#A8B5C7]">Weather</p>
                <p className="text-base font-semibold font-mono tabular-nums text-[#F5F8FF] mt-0.5">
                  {effTelemetry?.weather ? `${effTelemetry.weather.temperatureC.toFixed(1)}°C` : '—'}
                </p>
                <p className="text-xs text-[#A8B5C7] truncate">
                  {effTelemetry?.weather?.conditionText || 'Unavailable'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A8B5C7]">Air Quality</p>
                <p className="text-base font-semibold font-mono tabular-nums text-[#F5F8FF] mt-0.5">
                  {effTelemetry?.airQuality ? `${effTelemetry.airQuality.aqi} UAQI` : '—'}
                </p>
                <p className="text-xs text-[#A8B5C7] truncate">
                  {effTelemetry?.airQuality?.category || 'Unavailable'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A8B5C7]">Elevation</p>
                <p className="text-base font-semibold font-mono tabular-nums text-[#F5F8FF] mt-0.5">
                  {effTelemetry?.elevation ? `${effTelemetry.elevation.meters.toFixed(1)} m` : '—'}
                </p>
                <p className="text-xs text-[#A8B5C7]">Above sea level</p>
              </div>
              <div>
                <p className="text-xs text-[#A8B5C7]">Official Alerts</p>
                <p className="text-base font-semibold font-mono tabular-nums text-[#F5F8FF] mt-0.5">
                  {effTelemetry?.weatherAlerts?.length ?? 0}
                </p>
                <p className="text-xs text-[#A8B5C7]">Active feeds</p>
              </div>
            </div>
          </div>

          {/* Recommended Safer Locations Nearby */}
          <div className="xl:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00C878] shrink-0" />
              <h4 className="text-sm font-semibold text-[#F5F8FF]">
                Suitable Safer Locations Nearby
              </h4>
            </div>

            {saferPlaces.length === 0 ? (
              <p className="text-sm text-[#A8B5C7] bg-[#0D1B2A] border border-[#1E334F] rounded-lg p-4">
                No verified nearby facilities returned for this location. Check Area Intelligence or open local emergency services if needed.
              </p>
            ) : (
              <div className="divide-y divide-[#1E334F] bg-[#0D1B2A] border border-[#1E334F] rounded-lg">
                {saferPlaces.slice(0, 4).map((place, idx) => (
                  <div key={place.placeId || idx} className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#00D4FF]">{place.category}</p>
                        <p className="text-sm font-semibold text-[#F5F8FF]">{place.placeName}</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#F5F8FF] whitespace-nowrap shrink-0">
                        {(place.distanceMeters / 1000).toFixed(2)} km
                      </span>
                    </div>
                    <p className="text-xs text-[#A8B5C7]">{place.formattedAddress}</p>
                    {typeof place.elevationDeltaMeters === 'number' && (
                      <p className="text-xs font-mono tabular-nums text-[#00C878]">
                        {place.elevationDeltaMeters >= 0 ? '+' : ''}
                        {place.elevationDeltaMeters.toFixed(1)} m elevation vs. current spot
                      </p>
                    )}
                    <p className="text-xs text-[#A8B5C7] leading-relaxed">{place.whySaferHere}</p>
                    {place.directionsUri && (
                      <a
                        href={place.directionsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] pt-0.5 transition-colors"
                      >
                        <span>Directions</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Row 3: Immediate Actions — What To Do / What NOT To Do */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-[#1E334F]">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
              <CheckCircle2 className="w-4 h-4 text-[#00C878]" />
              <span>Immediate Actions — What To Do</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('actions')}
              className="text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap transition-colors"
            >
              Action Plan
            </button>
          </div>
          <ul className="space-y-2 text-sm text-[#F5F8FF]/90">
            {q.whatToDo.slice(0, 4).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-xs text-[#00C878] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-[#1E334F]">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
              <Ban className="w-4 h-4 text-[#FF3B4A]" />
              <span>What NOT To Do</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('actions')}
              className="text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap transition-colors"
            >
              Full Guidance
            </button>
          </div>
          <ul className="space-y-2 text-sm text-[#F5F8FF]/90">
            {q.whatToAvoid.slice(0, 4).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-xs text-[#FF3B4A] mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Row 4: Action Plan + Intelligent Suggestions & Recent Reports */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1E334F]">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
              <ClipboardList className="w-4 h-4 text-[#00D4FF]" />
              <span>Action Plan Highlights</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('actions')}
              className="text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap transition-colors"
            >
              Interactive Checklist
            </button>
          </div>
          <div className="divide-y divide-[#1E334F]">
            {activeReport.actionPlan.slice(0, 4).map((step) => (
              <div key={step.stepNumber} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#F5F8FF]">
                    {step.stepNumber}. {step.action}
                  </p>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      step.priority === 'Immediate'
                        ? 'text-[#FF3B4A]'
                        : step.priority === 'Short-Term'
                        ? 'text-[#FFC247]'
                        : 'text-[#A8B5C7]'
                    }`}
                  >
                    {step.priority}
                  </span>
                </div>
                <p className="text-xs text-[#A8B5C7]">
                  {step.timeframe} · {step.targetAudience}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-6 bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1E334F]">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
              <Lightbulb className="w-4 h-4 text-[#00D4FF]" />
              <span>Intelligent Suggestions & Recent Reports</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('history')}
              className="text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] whitespace-nowrap transition-colors"
            >
              Situation History ({reports.length})
            </button>
          </div>

          <div className="space-y-3">
            {activeReport.intelligentSuggestions.slice(0, 2).map((sug, idx) => (
              <div key={idx} className="bg-[#0D1B2A] border border-[#1E334F] rounded-lg p-3 space-y-1">
                <p className="text-xs font-semibold text-[#F5F8FF]">{sug.title}</p>
                <p className="text-xs text-[#A8B5C7] leading-relaxed">{sug.detail}</p>
              </div>
            ))}
          </div>

          {reports.length > 1 && (
            <div className="pt-2 border-t border-[#1E334F] space-y-1.5">
              <p className="text-xs font-medium text-[#A8B5C7]">Recent Reports</p>
              <div className="divide-y divide-[#1E334F]">
                {reports.slice(0, 3).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => onSelectReport(rep)}
                    className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-[#0D1B2A]/60 rounded px-1.5 transition-colors"
                  >
                    <span className="text-xs font-medium text-[#F5F8FF] truncate">
                      {rep.title}
                    </span>
                    <RiskIndicator level={rep.dangerPrediction.riskLevel} size="sm" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
