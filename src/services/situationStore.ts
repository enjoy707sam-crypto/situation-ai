import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import type {
  AreaTelemetry,
  SituationAnalysisResult,
} from '../types/situation';

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function clampStringArray(val: unknown, maxItems: number, maxItemLen = 500): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .slice(0, maxItems)
    .map((s) => s.slice(0, maxItemLen));
}

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

function sanitizeTelemetry(telemetry: AreaTelemetry | null): AreaTelemetry | null {
  if (!telemetry) return null;
  const compact: AreaTelemetry = {
    geocoded: telemetry.geocoded ? stripUndefinedDeep(telemetry.geocoded) : null,
    elevation: telemetry.elevation ? stripUndefinedDeep(telemetry.elevation) : null,
    weather: telemetry.weather ? stripUndefinedDeep(telemetry.weather) : null,
    weatherAlerts: Array.isArray(telemetry.weatherAlerts)
      ? stripUndefinedDeep(telemetry.weatherAlerts.slice(0, 5))
      : [],
    airQuality: telemetry.airQuality ? stripUndefinedDeep(telemetry.airQuality) : null,
    saferPlaces: Array.isArray(telemetry.saferPlaces)
      ? stripUndefinedDeep(telemetry.saferPlaces.slice(0, 6))
      : [],
    apiErrors: clampStringArray(telemetry.apiErrors, 5, 240),
    quotaExceeded: Boolean(telemetry.quotaExceeded),
  };
  return compact;
}

function sanitizeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `sit_${Date.now()}`;
}

export function buildFirestoreSituationPayload(
  uid: string,
  report: SituationAnalysisResult
) {
  const safeId = sanitizeId(report.id);
  const loc = report.location;
  const safeLocation: Record<string, unknown> = {
    country: clampString(loc.country, 120),
    state: clampString(loc.state, 120),
    city: clampString(loc.city, 120),
    area: clampString(loc.area, 160),
    street: clampString(loc.street, 240),
    detectedViaGps: Boolean(loc.detectedViaGps),
    formattedAddress: loc.formattedAddress ? clampString(loc.formattedAddress, 400) : null,
    latitude: typeof loc.latitude === 'number' && !Number.isNaN(loc.latitude) ? loc.latitude : null,
    longitude: typeof loc.longitude === 'number' && !Number.isNaN(loc.longitude) ? loc.longitude : null,
    accuracyMeters:
      typeof loc.accuracyMeters === 'number' && !Number.isNaN(loc.accuracyMeters)
        ? loc.accuracyMeters
        : null,
  };

  const completedSteps = Array.isArray(report.completedSteps)
    ? report.completedSteps.filter((n) => Number.isInteger(n) && n >= 0).slice(0, 20)
    : [];

  return {
    id: safeId,
    ownerId: uid,
    status: 'active' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdAtIso: clampString(report.createdAt || new Date().toISOString(), 40),
    title: clampString(report.title || 'Location Safety Brief', 240),
    category: clampString(report.category || 'Current Location Safety Check', 80),
    safetyStatus: report.safetyStatus,
    locationSafetySummary: clampString(report.locationSafetySummary, 2000),
    overviewSummary: clampString(report.overviewSummary, 3000),
    userDescription: clampString(report.userDescription, 4000),
    location: safeLocation,
    attachmentNames: clampStringArray(report.attachmentNames, 5, 160),
    completedSteps,
    eightQuestions: {
      whatIsHappening: clampString(report.eightQuestions?.whatIsHappening, 2500),
      whyMightItBeHappening: clampString(report.eightQuestions?.whyMightItBeHappening, 2500),
      conditionsPresent: clampStringArray(report.eightQuestions?.conditionsPresent, 12),
      possibleDangers: clampStringArray(report.eightQuestions?.possibleDangers, 12),
      whoOrWhatAffected: clampStringArray(report.eightQuestions?.whoOrWhatAffected, 12),
      whatToDo: clampStringArray(report.eightQuestions?.whatToDo, 12),
      whatToAvoid: clampStringArray(report.eightQuestions?.whatToAvoid, 12),
      additionalInfoNeeded: clampStringArray(report.eightQuestions?.additionalInfoNeeded, 12),
    },
    epistemicBreakdown: {
      verifiedFacts: stripUndefinedDeep(
        (report.epistemicBreakdown?.verifiedFacts || []).slice(0, 12)
      ),
      assumptions: stripUndefinedDeep(
        (report.epistemicBreakdown?.assumptions || []).slice(0, 12)
      ),
      aiPredictions: stripUndefinedDeep(
        (report.epistemicBreakdown?.aiPredictions || []).slice(0, 12)
      ),
    },
    dangerPrediction: {
      riskLevel: report.dangerPrediction.riskLevel,
      classificationDefinition: clampString(
        report.dangerPrediction.classificationDefinition || 'Assessment completed.',
        500
      ),
      riskDescription: clampString(report.dangerPrediction.riskDescription, 2500),
      supportingEvidence: clampStringArray(report.dangerPrediction.supportingEvidence, 12),
      possibleConsequences: clampStringArray(report.dangerPrediction.possibleConsequences, 12),
      recommendedPrecautions: clampStringArray(report.dangerPrediction.recommendedPrecautions, 12),
      aiConfidencePercent: Math.max(
        0,
        Math.min(100, Math.round(Number(report.dangerPrediction.aiConfidencePercent ?? 50)))
      ),
      aiConfidenceLabel: report.dangerPrediction.aiConfidenceLabel,
      confidenceRationale: clampString(report.dangerPrediction.confidenceRationale, 1500),
      historicalComparison: clampString(report.dangerPrediction.historicalComparison, 2000),
      unusualChangesDetected: clampStringArray(
        report.dangerPrediction.unusualChangesDetected,
        12
      ),
    },
    areaIntelligence: {
      areaClassification: clampString(report.areaIntelligence?.areaClassification, 300),
      geographicalProfile: clampString(report.areaIntelligence?.geographicalProfile, 2500),
      terrainAndDrainageNotes: clampString(report.areaIntelligence?.terrainAndDrainageNotes, 2500),
      infrastructureVulnerabilities: clampStringArray(
        report.areaIntelligence?.infrastructureVulnerabilities,
        12
      ),
      localPreparednessContext: clampString(
        report.areaIntelligence?.localPreparednessContext,
        2500
      ),
    },
    recommendedSaferLocations: stripUndefinedDeep(
      (report.recommendedSaferLocations || []).slice(0, 8)
    ),
    intelligentSuggestions: stripUndefinedDeep(
      (report.intelligentSuggestions || []).slice(0, 8)
    ),
    actionPlan: stripUndefinedDeep((report.actionPlan || []).slice(0, 12)),
    groundingSources: stripUndefinedDeep((report.groundingSources || []).slice(0, 15)),
    areaTelemetry: sanitizeTelemetry(report.areaTelemetry),
  };
}

function docToSituationResult(data: Record<string, any>): SituationAnalysisResult {
  const createdAtIso =
    typeof data.createdAtIso === 'string' && data.createdAtIso
      ? data.createdAtIso
      : data.createdAt instanceof Timestamp
      ? data.createdAt.toDate().toISOString()
      : new Date().toISOString();

  return {
    id: String(data.id),
    createdAt: createdAtIso,
    title: String(data.title || ''),
    category: String(data.category || ''),
    location: data.location,
    userDescription: String(data.userDescription || ''),
    attachmentNames: Array.isArray(data.attachmentNames) ? data.attachmentNames : [],
    safetyStatus: data.safetyStatus,
    locationSafetySummary: String(data.locationSafetySummary || ''),
    overviewSummary: String(data.overviewSummary || ''),
    eightQuestions: data.eightQuestions,
    epistemicBreakdown: data.epistemicBreakdown,
    dangerPrediction: data.dangerPrediction,
    areaIntelligence: data.areaIntelligence,
    recommendedSaferLocations: Array.isArray(data.recommendedSaferLocations)
      ? data.recommendedSaferLocations
      : [],
    intelligentSuggestions: Array.isArray(data.intelligentSuggestions)
      ? data.intelligentSuggestions
      : [],
    actionPlan: Array.isArray(data.actionPlan) ? data.actionPlan : [],
    groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
    areaTelemetry: data.areaTelemetry || null,
    completedSteps: Array.isArray(data.completedSteps) ? data.completedSteps : [],
    status: data.status === 'archived' ? 'archived' : 'active',
  };
}

export function subscribeUserSituations(
  uid: string,
  onData: (reports: SituationAnalysisResult[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const collectionPath = `users/${uid}/situations`;
  const q = query(collection(db, 'users', uid, 'situations'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => docToSituationResult(d.data()))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrappedErr) {
        if (onError) {
          onError(wrappedErr instanceof Error ? wrappedErr : new Error(String(wrappedErr)));
        } else {
          throw wrappedErr;
        }
      }
    }
  );
}

export async function saveSituationToFirestore(
  uid: string,
  report: SituationAnalysisResult
): Promise<void> {
  const payload = buildFirestoreSituationPayload(uid, report);
  const docPath = `users/${uid}/situations/${payload.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'situations', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateSituationCompletedSteps(
  uid: string,
  situationId: string,
  completedSteps: number[]
): Promise<void> {
  const safeId = sanitizeId(situationId);
  const docPath = `users/${uid}/situations/${safeId}`;
  const clamped = completedSteps
    .filter((n) => Number.isInteger(n) && n >= 0)
    .slice(0, 20);
  try {
    await updateDoc(doc(db, 'users', uid, 'situations', safeId), {
      completedSteps: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteSituationFromFirestore(
  uid: string,
  situationId: string
): Promise<void> {
  const safeId = sanitizeId(situationId);
  const docPath = `users/${uid}/situations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'situations', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
