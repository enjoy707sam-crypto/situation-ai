export type RiskLevel = 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK';

export type LocationSafetyStatus =
  | 'SAFE / LOW RISK'
  | 'POTENTIALLY UNSAFE'
  | 'UNSAFE — IMMEDIATE CAUTION';

export interface LocationInput {
  country: string;
  state: string;
  city: string;
  area: string;
  street: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters?: number | null;
  detectedViaGps?: boolean;
  formattedAddress?: string;
}

export interface UploadedAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  previewUrl?: string;
  extractedText?: string;
}

export interface WeatherAlertItem {
  alertId: string;
  title: string;
  eventType: string;
  areaName: string;
  severity?: string;
  certainty?: string;
  urgency?: string;
  description?: string;
  instructions?: string[];
  startTime?: string;
  expirationTime?: string;
  dataSource?: {
    publisher?: string;
    name: string;
    authorityUri: string;
  };
}

export interface SaferPlaceCandidate {
  id: string;
  name: string;
  primaryType: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  elevationMeters?: number;
  elevationDeltaMeters?: number;
  directionsUri?: string;
  placeUri?: string;
}

export interface RecommendedSaferLocation {
  placeId?: string;
  placeName: string;
  category: string;
  formattedAddress: string;
  distanceMeters: number;
  elevationDeltaMeters?: number;
  whySaferHere: string;
  directionsUri?: string;
  lat?: number;
  lng?: number;
}

export interface AreaTelemetry {
  geocoded: {
    formattedAddress: string;
    lat: number;
    lng: number;
    placeId?: string;
    plusCode?: string;
    types?: string[];
    components?: {
      country?: string;
      state?: string;
      city?: string;
      area?: string;
      street?: string;
    };
  } | null;
  elevation: {
    meters: number;
    resolutionMeters?: number;
  } | null;
  weather: {
    conditionText: string;
    conditionType: string;
    temperatureC: number;
    feelsLikeC?: number;
    humidityPercent: number;
    windKph: number;
    windGustKph?: number;
    windCardinal?: string;
    precipitationProbability: number;
    precipitationMm?: number;
    thunderstormProbability?: number;
    pressureMb?: number;
    visibilityKm?: number;
    tempChange24hC?: number;
    past24hPrecipMm?: number;
    observedAt?: string;
    timeZoneId?: string;
  } | null;
  weatherAlerts: WeatherAlertItem[];
  airQuality: {
    aqi: number;
    category: string;
    dominantPollutant: string;
    displayName: string;
    pollutants: Array<{
      code: string;
      displayName: string;
      value: number;
      units: string;
    }>;
    healthRecommendation?: string;
  } | null;
  saferPlaces: SaferPlaceCandidate[];
  apiErrors?: string[];
  quotaExceeded?: boolean;
}

export interface EpistemicFact {
  statement: string;
  source: string;
}

export interface EpistemicAssumption {
  statement: string;
  rationale: string;
}

export interface EpistemicPrediction {
  prediction: string;
  likelihood: string;
  timeframe: string;
  caveat: string;
}

export interface ActionPlanItem {
  stepNumber: number;
  action: string;
  priority: 'Immediate' | 'Short-Term' | 'Preventive';
  timeframe: string;
  targetAudience: string;
}

export interface IntelligentSuggestion {
  title: string;
  detail: string;
  category: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SituationAnalysisResult {
  id: string;
  createdAt: string;
  title: string;
  category: string;
  location: LocationInput;
  userDescription: string;
  attachmentNames: string[];
  safetyStatus: LocationSafetyStatus;
  locationSafetySummary: string;
  overviewSummary: string;
  eightQuestions: {
    whatIsHappening: string;
    whyMightItBeHappening: string;
    conditionsPresent: string[];
    possibleDangers: string[];
    whoOrWhatAffected: string[];
    whatToDo: string[];
    whatToAvoid: string[];
    additionalInfoNeeded: string[];
  };
  epistemicBreakdown: {
    verifiedFacts: EpistemicFact[];
    assumptions: EpistemicAssumption[];
    aiPredictions: EpistemicPrediction[];
  };
  dangerPrediction: {
    riskLevel: RiskLevel;
    classificationDefinition: string;
    riskDescription: string;
    supportingEvidence: string[];
    possibleConsequences: string[];
    recommendedPrecautions: string[];
    aiConfidencePercent: number;
    aiConfidenceLabel: 'Low' | 'Moderate' | 'High';
    confidenceRationale: string;
    historicalComparison: string;
    unusualChangesDetected: string[];
  };
  areaIntelligence: {
    areaClassification: string;
    geographicalProfile: string;
    terrainAndDrainageNotes: string;
    infrastructureVulnerabilities: string[];
    localPreparednessContext: string;
  };
  recommendedSaferLocations: RecommendedSaferLocation[];
  intelligentSuggestions: IntelligentSuggestion[];
  actionPlan: ActionPlanItem[];
  groundingSources: GroundingSource[];
  areaTelemetry: AreaTelemetry | null;
  completedSteps?: number[];
  status?: 'active' | 'archived';
}

export const SITUATION_CATEGORIES = [
  'Current Location Safety Check',
  'Floods',
  'Heavy Rainfall',
  'Natural Disaster',
  'Earthquake',
  'Storm',
  'Road Accident',
  'Fire Emergency',
  'Environmental Hazard',
  'Public Safety',
  'Infrastructure Problem',
  'Everyday Location Situation',
] as const;

export const RISK_DEFINITIONS: Record<RiskLevel, string> = {
  'LOW RISK': 'No significant danger indicators identified in the available information.',
  'MEDIUM RISK': 'Potential hazards exist and require attention.',
  'HIGH RISK': 'Serious warning signs require immediate attention and appropriate professional assistance.',
};
