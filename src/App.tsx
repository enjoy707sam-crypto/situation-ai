import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  ClipboardList,
  Compass,
  History,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Navigation,
  Plus,
  ShieldAlert,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ActionPlanView } from './components/ActionPlanView';
import { AreaIntelligenceView } from './components/AreaIntelligenceView';
import { DangerPredictionView } from './components/DangerPredictionView';
import { HistoryView } from './components/HistoryView';
import { OverviewView, type DashboardTab } from './components/OverviewView';
import { RiskIndicator } from './components/RiskBadge';
import { SituationComposer } from './components/SituationComposer';
import { SituationIntelligenceView } from './components/SituationIntelligenceView';
import { ensureUserDocuments, useFirebase } from './contexts/FirebaseContext';
import { getFirestoreUpgradeUrl, isFirestoreQuotaError } from './firebase';
import {
  deleteSituationFromFirestore,
  saveSituationToFirestore,
  subscribeUserSituations,
  updateSituationCompletedSteps,
} from './services/situationStore';
import type {
  AreaTelemetry,
  LocationInput,
  SituationAnalysisResult,
  UploadedAttachment,
} from './types/situation';

const EMPTY_LOCATION: LocationInput = {
  country: '',
  state: '',
  city: '',
  area: '',
  street: '',
  latitude: null,
  longitude: null,
  accuracyMeters: null,
  detectedViaGps: false,
};

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'intelligence', label: 'Situation Analysis', Icon: BrainCircuit },
  { id: 'danger', label: 'Danger Prediction', Icon: ShieldAlert },
  { id: 'area', label: 'Area Intelligence', Icon: Compass },
  { id: 'actions', label: 'Action Plan', Icon: ClipboardList },
  { id: 'history', label: 'Situation History', Icon: History },
];

export default function App() {
  const { user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser } =
    useFirebase();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  // Maps & Firestore Quota State
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(false);

  // Situation History & Active Report
  const [reports, setReports] = useState<SituationAnalysisResult[]>([]);
  const [activeReport, setActiveReport] = useState<SituationAnalysisResult | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const activeReportIdRef = useRef<string | null>(null);
  const sessionReportsRef = useRef<SituationAnalysisResult[]>([]);

  // Intake & Real-Time Location State
  const [location, setLocation] = useState<LocationInput>(EMPTY_LOCATION);
  const [category, setCategory] = useState<string>('Current Location Safety Check');
  const [description, setDescription] = useState<string>('');
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [telemetry, setTelemetry] = useState<AreaTelemetry | null>(null);
  const [isFetchingTelemetry, setIsFetchingTelemetry] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    activeReportIdRef.current = activeReport?.id || null;
  }, [activeReport]);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Load Firestore data ONLY when authReady and user is authenticated
  useEffect(() => {
    if (!authReady) return;

    if (user && user.emailVerified) {
      setHistoryLoading(true);
      const pendingSessionReports = [...sessionReportsRef.current];
      sessionReportsRef.current = [];

      if (pendingSessionReports.length > 0) {
        void (async () => {
          try {
            await ensureUserDocuments(user);
            for (const item of pendingSessionReports) {
              await saveSituationToFirestore(user.uid, item);
            }
          } catch (err) {
            if (isFirestoreQuotaError(err)) {
              setFirestoreQuotaExceeded(true);
            }
          }
        })();
      }

      const unsubscribe = subscribeUserSituations(
        user.uid,
        (loaded) => {
          setReports(loaded);
          setHistoryLoading(false);
          const currentId = activeReportIdRef.current;
          const matched = currentId ? loaded.find((r) => r.id === currentId) : null;
          if (matched) {
            setActiveReport(matched);
          } else if (loaded.length > 0) {
            setActiveReport(loaded[0]);
            setLocation(loaded[0].location);
            setTelemetry(loaded[0].areaTelemetry);
          } else {
            setActiveReport(null);
          }
        },
        (err) => {
          setHistoryLoading(false);
          if (isFirestoreQuotaError(err)) {
            setFirestoreQuotaExceeded(true);
          } else {
            setAnalysisError('Unable to load synced reports from Firebase Firestore.');
          }
        }
      );

      return () => unsubscribe();
    }

    // Unauthenticated fallback: load local session history without attaching Firestore listeners
    let mounted = true;
    (async () => {
      try {
        const res = await fetch('/api/situations');
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        const loaded: SituationAnalysisResult[] = Array.isArray(data.situations)
          ? data.situations
          : [];
        setReports(loaded);
        if (loaded.length > 0) {
          setActiveReport(loaded[0]);
          setLocation(loaded[0].location);
          setTelemetry(loaded[0].areaTelemetry);
        }
      } catch {
        // Ignore initial fetch error; user can detect location directly
      } finally {
        if (mounted) setHistoryLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [authReady, user]);

  const fetchTelemetryForLocation = useCallback(
    async (targetLocation: LocationInput): Promise<{
      telemetry: AreaTelemetry | null;
      enrichedLocation: LocationInput;
    }> => {
      setIsFetchingTelemetry(true);
      try {
        const res = await fetch('/api/area-intel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ location: targetLocation }),
        });
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return { telemetry: null, enrichedLocation: targetLocation };
        }
        const data = await res.json();
        const t: AreaTelemetry | null = data?.telemetry || null;
        if (t) {
          if (t.quotaExceeded) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setTelemetry(t);
          if (t.geocoded) {
            const c = t.geocoded.components;
            const enriched: LocationInput = {
              ...targetLocation,
              country: targetLocation.country || c?.country || '',
              state: targetLocation.state || c?.state || '',
              city: targetLocation.city || c?.city || '',
              area: targetLocation.area || c?.area || '',
              street: targetLocation.street || c?.street || '',
              latitude: t.geocoded.lat,
              longitude: t.geocoded.lng,
              formattedAddress: t.geocoded.formattedAddress,
            };
            setLocation(enriched);
            return { telemetry: t, enrichedLocation: enriched };
          }
        }
        return { telemetry: t, enrichedLocation: targetLocation };
      } catch {
        return { telemetry: null, enrichedLocation: targetLocation };
      } finally {
        setIsFetchingTelemetry(false);
      }
    },
    []
  );

  const runAnalysis = useCallback(
    async (
      targetLocation: LocationInput,
      targetCategory: string,
      targetDescription: string,
      targetAttachments: UploadedAttachment[],
      prefetchedTelemetry?: AreaTelemetry | null
    ) => {
      setAnalysisError(null);
      setIsAnalyzing(true);
      try {
        const isSignedInVerified = Boolean(user && user.emailVerified);
        const relatedHistory = isSignedInVerified
          ? reports
              .filter((h) => {
                const sameCity =
                  targetLocation.city &&
                  h.location.city &&
                  h.location.city.toLowerCase() === targetLocation.city.toLowerCase();
                const sameArea =
                  targetLocation.area &&
                  h.location.area &&
                  h.location.area.toLowerCase() === targetLocation.area.toLowerCase();
                return sameCity || sameArea;
              })
              .slice(0, 5)
              .map((h) => ({
                date: h.createdAt,
                category: h.category,
                title: h.title,
                riskLevel: h.dangerPrediction.riskLevel,
                summary: h.overviewSummary,
              }))
          : undefined;

        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            location: targetLocation,
            category: targetCategory,
            description: targetDescription,
            areaTelemetry: prefetchedTelemetry ?? undefined,
            skipLocalSave: isSignedInVerified,
            relatedHistory,
            attachments: targetAttachments.map(
              ({ id, name, mimeType, sizeBytes, base64Data, extractedText }) => ({
                id,
                name,
                mimeType,
                sizeBytes,
                base64Data,
                extractedText,
              })
            ),
          }),
        });

        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }

        const data = await res.json();
        if (!res.ok) {
          setAnalysisError(data?.error || 'Failed to analyze situation. Please try again.');
          return;
        }

        if (data?.analysis?.areaTelemetry?.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }

        if (data.analysis) {
          const analysisResult: SituationAnalysisResult = data.analysis;
          setActiveReport(analysisResult);
          setLocation(analysisResult.location);
          setTelemetry(analysisResult.areaTelemetry);

          if (isSignedInVerified && user) {
            try {
              await ensureUserDocuments(user);
              await saveSituationToFirestore(user.uid, analysisResult);
            } catch (fsErr) {
              if (isFirestoreQuotaError(fsErr)) {
                setFirestoreQuotaExceeded(true);
              } else {
                setAnalysisError(
                  'Analysis completed, but saving to Firebase Firestore failed.'
                );
              }
            }
          } else {
            sessionReportsRef.current = [
              analysisResult,
              ...sessionReportsRef.current,
            ].slice(0, 10);
          }
        }
        if (Array.isArray(data.situations)) {
          setReports(data.situations);
        }
        setComposerOpen(false);
        setActiveTab('overview');
      } catch (err) {
        setAnalysisError(
          err instanceof Error ? err.message : 'Network error while running safety analysis.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [reports, user]
  );

  const handleDetectCurrentLocation = useCallback(
    async (autoAssess = false) => {
      if (!navigator.geolocation) {
        setGpsError(
          'Browser geolocation is not available on this device. Please enter your real address manually.'
        );
        return;
      }

      setIsDetectingLocation(true);
      setGpsError(null);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const detectedLoc: LocationInput = {
            country: '',
            state: '',
            city: '',
            area: '',
            street: '',
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracyMeters: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
            detectedViaGps: true,
          };
          setLocation(detectedLoc);
          const { telemetry: resolvedTelemetry, enrichedLocation } =
            await fetchTelemetryForLocation(detectedLoc);
          setIsDetectingLocation(false);

          if (autoAssess) {
            await runAnalysis(
              enrichedLocation,
              'Current Location Safety Check',
              description,
              attachments,
              resolvedTelemetry
            );
          }
        },
        (err) => {
          setIsDetectingLocation(false);
          if (err.code === err.PERMISSION_DENIED) {
            setGpsError(
              'Location permission was denied. Enable browser location access or enter your real address manually.'
            );
          } else {
            setGpsError(
              err.message || 'Unable to retrieve your current location. Please try again or enter your address manually.'
            );
          }
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    },
    [attachments, description, fetchTelemetryForLocation, runAnalysis]
  );

  const handleAnalyzeSubmit = async () => {
    await runAnalysis(location, category, description, attachments, null);
  };

  const handleSelectReport = (report: SituationAnalysisResult) => {
    setActiveReport(report);
    setLocation(report.location);
    setTelemetry(report.areaTelemetry);
    setComposerOpen(false);
    setActiveTab('overview');
  };

  const handleDeleteReport = async (id: string) => {
    try {
      if (user && user.emailVerified) {
        await deleteSituationFromFirestore(user.uid, id);
        return;
      }
      const res = await fetch(`/api/situations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      const data = await res.json();
      const updated: SituationAnalysisResult[] = Array.isArray(data.situations)
        ? data.situations
        : [];
      setReports(updated);
      if (activeReport?.id === id) {
        setActiveReport(updated[0] || null);
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setFirestoreQuotaExceeded(true);
      }
    }
  };

  const handleUpdateCompletedSteps = async (reportId: string, nextSteps: number[]) => {
    if (!user || !user.emailVerified) return;
    try {
      await updateSituationCompletedSteps(user.uid, reportId, nextSteps);
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setFirestoreQuotaExceeded(true);
      }
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Overview';

  const requiresReportWarning =
    !activeReport &&
    (activeTab === 'intelligence' || activeTab === 'danger' || activeTab === 'actions');

  return (
    <div className="min-h-screen bg-[#07111F] text-[#F5F8FF] flex flex-col">
      {/* Required Google Maps Demo Key Quota Defense Sticky Banner */}
      {quotaExceeded && (
        <div className="bg-[#FFC247]/15 border-b border-[#FFC247]/40 text-[#FFC247] px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[#F5F8FF] hover:text-[#00D4FF]"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Firestore Usage Quota Banner */}
      {firestoreQuotaExceeded && (
        <div className="bg-[#FF3B4A]/15 border-b border-[#FF3B4A]/40 text-[#F5F8FF] px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50">
          <span>
            Firestore daily quota exceeded. Free-tier quota resets tomorrow; check usage or upgrade in the{' '}
            <a
              href={getFirestoreUpgradeUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[#00D4FF] hover:text-[#168BFF]"
            >
              Firebase Console
            </a>
            .
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-[#0D1B2A] border-r border-[#1E334F]">
          <div className="h-16 px-6 flex items-center border-b border-[#1E334F]">
            <span className="font-display text-lg font-bold tracking-tight text-[#F5F8FF] whitespace-nowrap">
              SITUATION <span className="text-[#00D4FF]">AI</span>
            </span>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id && !composerOpen;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setComposerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#168BFF] text-[#F5F8FF]'
                      : 'text-[#A8B5C7] hover:text-[#F5F8FF] hover:bg-[#13243A]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5F8FF]' : 'text-[#00D4FF]'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {activeReport && (
            <div className="p-4 mx-3 mb-3 bg-[#13243A] border border-[#1E334F] rounded-xl space-y-2">
              <p className="text-[11px] font-medium text-[#00D4FF]">Active Safety Brief</p>
              <p className="text-xs font-semibold text-[#F5F8FF] line-clamp-2">
                {activeReport.title}
              </p>
              <div className="pt-1">
                <RiskIndicator level={activeReport.dangerPrediction.riskLevel} size="sm" />
              </div>
            </div>
          )}

          {/* Firebase Account Sync Panel */}
          <div className="p-3 border-t border-[#1E334F]">
            {user ? (
              <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-3 space-y-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-8 h-8 rounded-full border border-[#1E334F] shrink-0 object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#168BFF]/20 border border-[#168BFF]/40 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4 text-[#00D4FF]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F5F8FF] truncate">
                      {user.displayName || 'Signed In'}
                    </p>
                    <p className="text-[11px] text-[#00C878] truncate">
                      Firebase Sync Active
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={signOutUser}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#A8B5C7] hover:text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#1E334F]/50 border border-[#1E334F] rounded-lg transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-3 space-y-2">
                <p className="text-[11px] text-[#A8B5C7] leading-snug">
                  Sign in with Google to save and sync your safety briefs across devices.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={!authReady || isSigningIn}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#168BFF]/15 border border-[#1E334F] hover:border-[#168BFF] rounded-lg transition-colors disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00D4FF]" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5 text-[#00D4FF]" />
                  )}
                  <span>Sign in with Google</span>
                </button>
                {authError && (
                  <p className="text-[11px] text-[#FF3B4A] leading-snug">{authError}</p>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#07111F]/75"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-64 bg-[#0D1B2A] h-full border-r border-[#1E334F] flex flex-col z-50">
              <div className="h-16 px-5 flex items-center justify-between border-b border-[#1E334F]">
                <span className="font-display text-lg font-bold tracking-tight text-[#F5F8FF]">
                  SITUATION <span className="text-[#00D4FF]">AI</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-[#A8B5C7] hover:text-[#F5F8FF]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {NAV_ITEMS.map(({ id, label, Icon }) => {
                  const active = activeTab === id && !composerOpen;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveTab(id);
                        setComposerOpen(false);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#168BFF] text-[#F5F8FF]'
                          : 'text-[#A8B5C7] hover:text-[#F5F8FF] hover:bg-[#13243A]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5F8FF]' : 'text-[#00D4FF]'}`} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-[#1E334F]">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      void signOutUser();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#F5F8FF] bg-[#13243A] border border-[#1E334F] rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[#00D4FF]" />
                    <span>Sign Out ({user.displayName || 'Account'})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void signInWithGoogle();
                      setMobileMenuOpen(false);
                    }}
                    disabled={!authReady || isSigningIn}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#13243A] border border-[#1E334F] rounded-lg"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#00D4FF]" />
                    <span>Sign in with Google</span>
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar */}
          <header className="h-16 bg-[#0D1B2A] border-b border-[#1E334F] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="lg:hidden p-2 -ml-2 text-[#A8B5C7] hover:text-[#F5F8FF] rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="lg:hidden font-display font-bold text-[#F5F8FF] whitespace-nowrap">
                  SITUATION <span className="text-[#00D4FF]">AI</span>
                </span>
                <span className="hidden lg:inline text-[#A8B5C7] whitespace-nowrap">
                  Real-Time Location Safety & Intelligence
                </span>
                <span className="text-[#1E334F]" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#F5F8FF] truncate">
                  {composerOpen ? 'Location Safety Check' : activeNavLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!user && (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={!authReady || isSigningIn}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#13243A] hover:bg-[#168BFF]/15 border border-[#1E334F] hover:border-[#168BFF] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Sign in with Google</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setComposerOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {composerOpen ? (
                  <>
                    <X className="w-4 h-4" />
                    <span>Close Intake</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>New Safety Check</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Content Container */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
            {composerOpen && (
              <SituationComposer
                location={location}
                onChangeLocation={setLocation}
                category={category}
                onChangeCategory={setCategory}
                description={description}
                onChangeDescription={setDescription}
                attachments={attachments}
                onChangeAttachments={setAttachments}
                isDetectingLocation={isDetectingLocation}
                gpsError={gpsError}
                onDetectCurrentLocation={() => handleDetectCurrentLocation(false)}
                isAnalyzing={isAnalyzing}
                error={analysisError}
                onSubmit={handleAnalyzeSubmit}
                onClose={activeReport ? () => setComposerOpen(false) : undefined}
              />
            )}

            {!composerOpen && historyLoading ? (
              <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-8 flex items-center gap-3 text-sm text-[#A8B5C7]">
                <Loader2 className="w-4 h-4 animate-spin text-[#00D4FF] shrink-0" />
                <span>Loading intelligence workspace...</span>
              </div>
            ) : !composerOpen && activeTab === 'area' ? (
              <AreaIntelligenceView
                location={location}
                onChangeLocation={setLocation}
                telemetry={telemetry}
                isFetchingTelemetry={isFetchingTelemetry}
                isDetectingLocation={isDetectingLocation}
                gpsError={gpsError}
                onDetectCurrentLocation={() => handleDetectCurrentLocation(false)}
                onFetchTelemetry={(override) =>
                  fetchTelemetryForLocation(override || location).then(() => undefined)
                }
                activeReport={activeReport}
                historicalReports={reports}
                onSelectHistoricalReport={handleSelectReport}
              />
            ) : !composerOpen && activeTab === 'history' ? (
              <HistoryView
                reports={reports}
                activeReportId={activeReport?.id || null}
                onSelectReport={handleSelectReport}
                onDeleteReport={handleDeleteReport}
                onStartNew={() => setComposerOpen(true)}
              />
            ) : !composerOpen && !activeReport ? (
              <div className="space-y-6">
                <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 sm:p-8 space-y-5">
                  <div className="max-w-3xl space-y-2">
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F8FF] text-balance">
                      Real-Time Location Safety & Intelligence
                    </h1>
                    <p className="text-sm sm:text-base text-[#A8B5C7] leading-relaxed">
                      Detect your actual location to assess whether your area may be unsafe right now, understand potential dangers, find suitable safer locations nearby, and get immediate protective actions.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleDetectCurrentLocation(true)}
                      disabled={isDetectingLocation || isAnalyzing}
                      className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold tracking-wide text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      {isDetectingLocation || isAnalyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>
                            {isDetectingLocation
                              ? 'DETECTING CURRENT LOCATION...'
                              : 'ANALYSING LOCATION SAFETY...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Navigation className="w-4 h-4" />
                          <span>DETECT MY CURRENT LOCATION</span>
                        </>
                      )}
                    </button>

                    <span className="text-xs text-[#A8B5C7]">
                      Never uses random cities or placeholder locations — analyses your actual location only.
                    </span>
                  </div>

                  {gpsError && (
                    <p className="text-xs text-[#FF3B4A] bg-[#FF3B4A]/10 border border-[#FF3B4A]/30 rounded-lg px-3.5 py-2.5">
                      {gpsError}
                    </p>
                  )}
                </section>

                <SituationComposer
                  location={location}
                  onChangeLocation={setLocation}
                  category={category}
                  onChangeCategory={setCategory}
                  description={description}
                  onChangeDescription={setDescription}
                  attachments={attachments}
                  onChangeAttachments={setAttachments}
                  isDetectingLocation={isDetectingLocation}
                  gpsError={gpsError}
                  onDetectCurrentLocation={() => handleDetectCurrentLocation(false)}
                  isAnalyzing={isAnalyzing}
                  error={analysisError}
                  onSubmit={handleAnalyzeSubmit}
                />
              </div>
            ) : !composerOpen && requiresReportWarning ? (
              <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[#F5F8FF]">
                  Detect your current location or submit a safety check to view this analysis.
                </p>
                <button
                  type="button"
                  onClick={() => handleDetectCurrentLocation(true)}
                  disabled={isDetectingLocation || isAnalyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  <span>DETECT MY CURRENT LOCATION</span>
                </button>
              </div>
            ) : !composerOpen && activeReport ? (
              <>
                {activeTab === 'overview' && (
                  <OverviewView
                    activeReport={activeReport}
                    reports={reports}
                    telemetry={telemetry}
                    onNavigateTab={setActiveTab}
                    onSelectReport={handleSelectReport}
                    onDetectLocation={() => handleDetectCurrentLocation(true)}
                    isDetectingLocation={isDetectingLocation}
                  />
                )}
                {activeTab === 'intelligence' && (
                  <SituationIntelligenceView report={activeReport} />
                )}
                {activeTab === 'danger' && <DangerPredictionView report={activeReport} />}
                {activeTab === 'actions' && (
                  <ActionPlanView
                    report={activeReport}
                    onUpdateCompletedSteps={handleUpdateCompletedSteps}
                  />
                )}
              </>
            ) : null}
          </main>
        </div>
      </div>
    </div>
  );
}
