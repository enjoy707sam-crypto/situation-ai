import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AreaTelemetry,
  GroundingSource,
  LocationInput,
  LocationSafetyStatus,
  RecommendedSaferLocation,
  SaferPlaceCandidate,
  SituationAnalysisResult,
  UploadedAttachment,
  WeatherAlertItem,
} from './src/types/situation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'situations.json');
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMapsApiKey(): string {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function ensureDataStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(HISTORY_FILE)) {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readSituations(): SituationAnalysisResult[] {
  ensureDataStore();
  try {
    const raw = fs.readFileSync(HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSituations(items: SituationAnalysisResult[]): void {
  ensureDataStore();
  const tmpFile = `${HISTORY_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(items, null, 2), 'utf-8');
  fs.renameSync(tmpFile, HISTORY_FILE);
}

function buildAddressQuery(loc: LocationInput): string {
  return [loc.street, loc.area, loc.city, loc.state, loc.country]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(', ');
}

function isQuotaError(status: number, bodyText: string): boolean {
  if (status === 429) return true;
  return (
    bodyText.includes('RESOURCE_EXHAUSTED') ||
    bodyText.includes('OVER_QUERY_LIMIT') ||
    bodyText.includes('OVER_DAILY_LIMIT')
  );
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function extractAddressComponents(
  components: Array<{ longText?: string; shortText?: string; types?: string[] }> | undefined
) {
  if (!Array.isArray(components)) return undefined;
  const find = (types: string[]) =>
    components.find((c) => Array.isArray(c.types) && types.some((t) => c.types!.includes(t)));

  const streetNumber = find(['street_number'])?.longText;
  const route = find(['route'])?.longText;
  const street = [streetNumber, route].filter(Boolean).join(' ') || find(['premise', 'subpremise'])?.longText;
  const area =
    find(['sublocality_level_1', 'sublocality', 'neighborhood'])?.longText ||
    find(['administrative_area_level_3'])?.longText;
  const city =
    find(['locality'])?.longText ||
    find(['postal_town'])?.longText ||
    find(['administrative_area_level_2'])?.longText;
  const state = find(['administrative_area_level_1'])?.longText;
  const country = find(['country'])?.longText;

  return { country, state, city, area, street };
}

async function fetchAreaTelemetry(
  loc: LocationInput,
  requestReferer?: string
): Promise<AreaTelemetry> {
  const apiKey = getMapsApiKey();
  const apiErrors: string[] = [];
  let quotaExceeded = false;

  const telemetry: AreaTelemetry = {
    geocoded: null,
    elevation: null,
    weather: null,
    weatherAlerts: [],
    airQuality: null,
    saferPlaces: [],
    apiErrors,
    quotaExceeded: false,
  };

  if (!apiKey) {
    apiErrors.push('Google Maps API key is not configured.');
    return telemetry;
  }

  const baseHeaders: Record<string, string> = {
    'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
  };
  if (requestReferer) {
    baseHeaders['Referer'] = requestReferer;
  }

  let lat = typeof loc.latitude === 'number' && !Number.isNaN(loc.latitude) ? loc.latitude : null;
  let lng = typeof loc.longitude === 'number' && !Number.isNaN(loc.longitude) ? loc.longitude : null;
  const addressQuery = buildAddressQuery(loc);

  // 1. Forward or Reverse Geocoding (v4)
  try {
    if (lat !== null && lng !== null) {
      const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      url.searchParams.append('location.latitude', String(lat));
      url.searchParams.append('location.longitude', String(lng));
      url.searchParams.append('languageCode', 'en');

      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'results.placeId,results.formattedAddress,results.addressComponents,results.location,results.types,results.plusCode',
        },
      });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
      } else if (res.ok) {
        const data = JSON.parse(text);
        const first = data?.results?.[0];
        if (first) {
          telemetry.geocoded = {
            formattedAddress:
              first.formattedAddress || addressQuery || 'Detected Current Location',
            lat: first.location?.latitude ?? lat,
            lng: first.location?.longitude ?? lng,
            placeId: first.placeId,
            plusCode: first.plusCode?.globalCode || first.plusCode?.compoundCode,
            types: first.types,
            components: extractAddressComponents(first.addressComponents),
          };
        }
      } else {
        apiErrors.push(`Reverse geocoding unavailable (${res.status}).`);
      }
    } else if (addressQuery) {
      const encoded = encodeURIComponent(addressQuery);
      const url = `https://geocode.googleapis.com/v4/geocode/address/${encoded}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'results.placeId,results.location,results.formattedAddress,results.addressComponents,results.types,results.plusCode',
        },
      });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
      } else if (res.ok) {
        const data = JSON.parse(text);
        const first = data?.results?.[0];
        if (first?.location) {
          lat = first.location.latitude;
          lng = first.location.longitude;
          telemetry.geocoded = {
            formattedAddress: first.formattedAddress || addressQuery,
            lat: lat!,
            lng: lng!,
            placeId: first.placeId,
            plusCode: first.plusCode?.globalCode || first.plusCode?.compoundCode,
            types: first.types,
            components: extractAddressComponents(first.addressComponents),
          };
        }
      } else {
        apiErrors.push(`Address geocoding unavailable (${res.status}).`);
      }
    }
  } catch (err) {
    apiErrors.push(`Geocoding error: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (lat === null || lng === null) {
    telemetry.quotaExceeded = quotaExceeded;
    return telemetry;
  }

  // 2. Parallel Weather, Weather Alerts, Air Quality, Elevation, and Nearby Safer Places
  const weatherPromise = (async () => {
    try {
      const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
      url.searchParams.append('key', apiKey);
      url.searchParams.append('location.latitude', String(lat));
      url.searchParams.append('location.longitude', String(lng));

      const res = await fetch(url.toString(), { method: 'GET', headers: baseHeaders });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
        return;
      }
      if (!res.ok) {
        apiErrors.push(`Weather conditions unavailable (${res.status}).`);
        return;
      }
      const d = JSON.parse(text);
      telemetry.weather = {
        conditionText: d.weatherCondition?.description?.text || 'Unavailable',
        conditionType: d.weatherCondition?.type || 'UNKNOWN',
        temperatureC: d.temperature?.degrees ?? 0,
        feelsLikeC: d.feelsLikeTemperature?.degrees,
        humidityPercent: d.relativeHumidity ?? 0,
        windKph: d.wind?.speed?.value ?? 0,
        windGustKph: d.wind?.gust?.value,
        windCardinal: d.wind?.direction?.cardinal,
        precipitationProbability: d.precipitation?.probability?.percent ?? 0,
        precipitationMm: d.precipitation?.qpf?.quantity,
        thunderstormProbability: d.thunderstormProbability,
        pressureMb: d.airPressure?.meanSeaLevelMillibars,
        visibilityKm: d.visibility?.distance,
        tempChange24hC: d.currentConditionsHistory?.temperatureChange?.degrees,
        past24hPrecipMm: d.currentConditionsHistory?.qpf?.quantity,
        observedAt: d.currentTime,
        timeZoneId: d.timeZone?.id,
      };
    } catch (err) {
      apiErrors.push(`Weather fetch error: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();

  const alertsPromise = (async () => {
    try {
      const url = new URL('https://weather.googleapis.com/v1/publicAlerts:lookup');
      url.searchParams.append('key', apiKey);
      url.searchParams.append('location.latitude', String(lat));
      url.searchParams.append('location.longitude', String(lng));
      url.searchParams.append('languageCode', 'en');

      const res = await fetch(url.toString(), { method: 'GET', headers: baseHeaders });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
        return;
      }
      if (!res.ok) {
        apiErrors.push(`Weather alerts unavailable (${res.status}).`);
        return;
      }
      const d = JSON.parse(text);
      const alerts = Array.isArray(d.weatherAlerts) ? d.weatherAlerts : [];
      telemetry.weatherAlerts = alerts.map((a: Record<string, any>): WeatherAlertItem => ({
        alertId: String(a.alertId || ''),
        title: String(a.alertTitle?.text || a.eventType || 'Weather Alert'),
        eventType: String(a.eventType || 'ALERT'),
        areaName: String(a.areaName || ''),
        severity: a.severity,
        certainty: a.certainty,
        urgency: a.urgency,
        description: a.description,
        instructions: Array.isArray(a.instruction) ? a.instruction : undefined,
        startTime: a.startTime,
        expirationTime: a.expirationTime,
        dataSource: a.dataSource
          ? {
              publisher: a.dataSource.publisher,
              name: a.dataSource.name || a.dataSource.publisher || 'Official Weather Authority',
              authorityUri: a.dataSource.authorityUri || 'https://www.weather.gov/',
            }
          : undefined,
      }));
    } catch (err) {
      apiErrors.push(`Weather alerts fetch error: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();

  const aqiPromise = (async () => {
    try {
      const url = `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          universalAqi: true,
          location: { latitude: lat, longitude: lng },
          extraComputations: [
            'HEALTH_RECOMMENDATIONS',
            'DOMINANT_POLLUTANT_CONCENTRATION',
            'POLLUTANT_CONCENTRATION',
            'LOCAL_AQI',
          ],
          languageCode: 'en',
        }),
      });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
        return;
      }
      if (!res.ok) {
        apiErrors.push(`Air quality unavailable (${res.status}).`);
        return;
      }
      const d = JSON.parse(text);
      const primaryIndex = d.indexes?.[0];
      if (primaryIndex) {
        telemetry.airQuality = {
          aqi: primaryIndex.aqi ?? 0,
          category: primaryIndex.category || 'Unknown',
          dominantPollutant: primaryIndex.dominantPollutant || 'N/A',
          displayName: primaryIndex.displayName || 'Universal AQI',
          pollutants: Array.isArray(d.pollutants)
            ? d.pollutants.slice(0, 6).map((p: Record<string, any>) => ({
                code: String(p.code || ''),
                displayName: String(p.displayName || p.code || ''),
                value: Number(p.concentration?.value ?? 0),
                units: String(p.concentration?.units || ''),
              }))
            : [],
          healthRecommendation: d.healthRecommendations?.generalPopulation,
        };
      }
    } catch (err) {
      apiErrors.push(`Air quality fetch error: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();

  const elevationPromise = (async () => {
    try {
      const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
      url.searchParams.append('locations', `${lat},${lng}`);
      url.searchParams.append('key', apiKey);
      url.searchParams.append('solution_id', GMP_SOLUTION_ID);

      const res = await fetch(url.toString(), { method: 'GET', headers: baseHeaders });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
        return;
      }
      if (!res.ok) {
        apiErrors.push(`Elevation unavailable (${res.status}).`);
        return;
      }
      const d = JSON.parse(text);
      if (d.status === 'OVER_QUERY_LIMIT' || d.status === 'OVER_DAILY_LIMIT') {
        quotaExceeded = true;
        return;
      }
      if (d.status === 'OK' && d.results?.[0]) {
        telemetry.elevation = {
          meters: Number(d.results[0].elevation ?? 0),
          resolutionMeters: d.results[0].resolution ? Number(d.results[0].resolution) : undefined,
        };
      }
    } catch (err) {
      apiErrors.push(`Elevation fetch error: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();

  const nearbyPlacesPromise = (async () => {
    try {
      const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.primaryTypeDisplayName,places.googleMapsLinks.directionsUri,places.googleMapsUri',
        },
        body: JSON.stringify({
          includedTypes: [
            'hospital',
            'police',
            'fire_station',
            'community_center',
            'park',
            'school',
            'library',
          ],
          maxResultCount: 12,
          rankPreference: 'DISTANCE',
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: 5000.0,
            },
          },
          languageCode: 'en',
        }),
      });
      const text = await res.text();
      if (isQuotaError(res.status, text)) {
        quotaExceeded = true;
        return;
      }
      if (!res.ok) {
        apiErrors.push(`Nearby safer locations lookup unavailable (${res.status}).`);
        return;
      }
      const d = JSON.parse(text);
      const rawPlaces = Array.isArray(d.places) ? d.places : [];
      telemetry.saferPlaces = rawPlaces
        .filter((p: Record<string, any>) => p.location?.latitude != null && p.location?.longitude != null)
        .map((p: Record<string, any>): SaferPlaceCandidate => {
          const pLat = Number(p.location.latitude);
          const pLng = Number(p.location.longitude);
          return {
            id: String(p.id || ''),
            name: String(p.displayName?.text || 'Nearby Location'),
            primaryType: String(
              p.primaryTypeDisplayName?.text ||
                (p.primaryType ? String(p.primaryType).replace(/_/g, ' ') : 'Facility')
            ),
            formattedAddress: String(p.formattedAddress || ''),
            lat: pLat,
            lng: pLng,
            distanceMeters: haversineMeters(lat!, lng!, pLat, pLng),
            directionsUri: p.googleMapsLinks?.directionsUri,
            placeUri: p.googleMapsUri,
          };
        });
    } catch (err) {
      apiErrors.push(`Nearby places fetch error: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();

  await Promise.all([
    weatherPromise,
    alertsPromise,
    aqiPromise,
    elevationPromise,
    nearbyPlacesPromise,
  ]);

  // Batch Elevation comparison for discovered nearby safer places
  if (telemetry.saferPlaces.length > 0 && telemetry.elevation) {
    try {
      const coordsParam = telemetry.saferPlaces.map((p) => `${p.lat},${p.lng}`).join('|');
      const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
      url.searchParams.append('locations', coordsParam);
      url.searchParams.append('key', apiKey);
      url.searchParams.append('solution_id', GMP_SOLUTION_ID);

      const res = await fetch(url.toString(), { method: 'GET', headers: baseHeaders });
      if (res.ok) {
        const d = await res.json();
        if (d.status === 'OK' && Array.isArray(d.results)) {
          telemetry.saferPlaces = telemetry.saferPlaces.map((place, idx) => {
            const elev = d.results[idx]?.elevation;
            if (typeof elev === 'number') {
              return {
                ...place,
                elevationMeters: Number(elev.toFixed(1)),
                elevationDeltaMeters: Number((elev - telemetry.elevation!.meters).toFixed(1)),
              };
            }
            return place;
          });
        }
      }
    } catch {
      // Elevation enrichment for candidates is optional
    }
  }

  telemetry.quotaExceeded = quotaExceeded;
  return telemetry;
}

const situationResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Concise factual title summarizing the situation and location.' },
    safetyStatus: {
      type: Type.STRING,
      description: 'Must be exactly one of: SAFE / LOW RISK, POTENTIALLY UNSAFE, UNSAFE — IMMEDIATE CAUTION',
    },
    locationSafetySummary: {
      type: Type.STRING,
      description: 'Direct, plain-language assessment of whether the user current location may be unsafe right now and why.',
    },
    overviewSummary: {
      type: Type.STRING,
      description: 'Executive intelligence summary of the current situation, key conditions, and immediate posture.',
    },
    eightQuestions: {
      type: Type.OBJECT,
      properties: {
        whatIsHappening: { type: Type.STRING },
        whyMightItBeHappening: { type: Type.STRING },
        conditionsPresent: { type: Type.ARRAY, items: { type: Type.STRING } },
        possibleDangers: { type: Type.ARRAY, items: { type: Type.STRING } },
        whoOrWhatAffected: { type: Type.ARRAY, items: { type: Type.STRING } },
        whatToDo: { type: Type.ARRAY, items: { type: Type.STRING } },
        whatToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } },
        additionalInfoNeeded: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'whatIsHappening',
        'whyMightItBeHappening',
        'conditionsPresent',
        'possibleDangers',
        'whoOrWhatAffected',
        'whatToDo',
        'whatToAvoid',
        'additionalInfoNeeded',
      ],
    },
    epistemicBreakdown: {
      type: Type.OBJECT,
      properties: {
        verifiedFacts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              statement: { type: Type.STRING },
              source: { type: Type.STRING },
            },
            required: ['statement', 'source'],
          },
        },
        assumptions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              statement: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['statement', 'rationale'],
          },
        },
        aiPredictions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prediction: { type: Type.STRING },
              likelihood: { type: Type.STRING },
              timeframe: { type: Type.STRING },
              caveat: { type: Type.STRING },
            },
            required: ['prediction', 'likelihood', 'timeframe', 'caveat'],
          },
        },
      },
      required: ['verifiedFacts', 'assumptions', 'aiPredictions'],
    },
    dangerPrediction: {
      type: Type.OBJECT,
      properties: {
        riskLevel: {
          type: Type.STRING,
          description: 'Must be exactly one of: LOW RISK, MEDIUM RISK, HIGH RISK',
        },
        riskDescription: { type: Type.STRING },
        supportingEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
        possibleConsequences: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendedPrecautions: { type: Type.ARRAY, items: { type: Type.STRING } },
        aiConfidencePercent: { type: Type.INTEGER, description: 'Integer between 15 and 98.' },
        aiConfidenceLabel: { type: Type.STRING, description: 'Low, Moderate, or High' },
        confidenceRationale: { type: Type.STRING },
        historicalComparison: { type: Type.STRING },
        unusualChangesDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'riskLevel',
        'riskDescription',
        'supportingEvidence',
        'possibleConsequences',
        'recommendedPrecautions',
        'aiConfidencePercent',
        'aiConfidenceLabel',
        'confidenceRationale',
        'historicalComparison',
        'unusualChangesDetected',
      ],
    },
    areaIntelligence: {
      type: Type.OBJECT,
      properties: {
        areaClassification: { type: Type.STRING },
        geographicalProfile: { type: Type.STRING },
        terrainAndDrainageNotes: { type: Type.STRING },
        infrastructureVulnerabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
        localPreparednessContext: { type: Type.STRING },
      },
      required: [
        'areaClassification',
        'geographicalProfile',
        'terrainAndDrainageNotes',
        'infrastructureVulnerabilities',
        'localPreparednessContext',
      ],
    },
    recommendedSaferLocations: {
      type: Type.ARRAY,
      description: 'Select up to 5 most suitable verified safer places ONLY from the VERIFIED NEARBY PLACES list provided in the prompt. Never invent place names or addresses.',
      items: {
        type: Type.OBJECT,
        properties: {
          placeId: { type: Type.STRING },
          placeName: { type: Type.STRING },
          whySaferHere: {
            type: Type.STRING,
            description: 'Why this verified place is suitable given the local hazards, terrain elevation difference, and facility type.',
          },
        },
        required: ['placeId', 'placeName', 'whySaferHere'],
      },
    },
    intelligentSuggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          category: { type: Type.STRING },
        },
        required: ['title', 'detail', 'category'],
      },
    },
    actionPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          action: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'Immediate, Short-Term, or Preventive' },
          timeframe: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
        },
        required: ['stepNumber', 'action', 'priority', 'timeframe', 'targetAudience'],
      },
    },
  },
  required: [
    'title',
    'safetyStatus',
    'locationSafetySummary',
    'overviewSummary',
    'eightQuestions',
    'epistemicBreakdown',
    'dangerPrediction',
    'areaIntelligence',
    'recommendedSaferLocations',
    'intelligentSuggestions',
    'actionPlan',
  ],
};

async function startServer() {
  ensureDataStore();
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/situations', (_req: Request, res: Response) => {
    const items = readSituations();
    res.json({ situations: items });
  });

  app.delete('/api/situations/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const items = readSituations();
    const filtered = items.filter((item) => item.id !== id);
    writeSituations(filtered);
    res.json({ ok: true, situations: filtered });
  });

  app.post('/api/area-intel', async (req: Request, res: Response) => {
    try {
      const location: LocationInput = req.body?.location;
      if (!location) {
        res.status(400).json({ error: 'Location input is required.' });
        return;
      }
      const referer = (req.headers.referer || req.headers.origin || process.env.APP_URL || '') as string;
      const telemetry = await fetchAreaTelemetry(location, referer);
      res.json({ telemetry });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to retrieve area telemetry.',
      });
    }
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const location: LocationInput = req.body?.location;
      const category: string = req.body?.category || 'Current Location Safety Check';
      const rawDescription: string = (req.body?.description || '').trim();
      const attachments: UploadedAttachment[] = Array.isArray(req.body?.attachments)
        ? req.body.attachments
        : [];
      const skipLocalSave = Boolean(req.body?.skipLocalSave);
      const clientRelatedHistory = Array.isArray(req.body?.relatedHistory)
        ? req.body.relatedHistory
        : null;
      let areaTelemetry: AreaTelemetry | null = req.body?.areaTelemetry || null;

      if (
        !location ||
        (!buildAddressQuery(location) && (location.latitude === null || location.longitude === null))
      ) {
        res.status(400).json({
          error: 'Please detect your current location or enter an address.',
        });
        return;
      }

      const description =
        rawDescription ||
        'Evaluate whether my current detected location is safe right now, identify any environmental, weather, terrain, or local hazards, and recommend nearby safer locations if needed.';

      const referer = (req.headers.referer || req.headers.origin || process.env.APP_URL || '') as string;
      if (!areaTelemetry) {
        areaTelemetry = await fetchAreaTelemetry(location, referer);
      }

      const comps = areaTelemetry?.geocoded?.components;
      const effectiveLocation: LocationInput = {
        ...location,
        country: location.country || comps?.country || '',
        state: location.state || comps?.state || '',
        city: location.city || comps?.city || '',
        area: location.area || comps?.area || '',
        street: location.street || comps?.street || '',
        latitude: areaTelemetry?.geocoded?.lat ?? location.latitude,
        longitude: areaTelemetry?.geocoded?.lng ?? location.longitude,
        formattedAddress:
          areaTelemetry?.geocoded?.formattedAddress ||
          location.formattedAddress ||
          buildAddressQuery(location),
      };

      const ai = getAiClient();
      const locationDisplay =
        effectiveLocation.formattedAddress ||
        buildAddressQuery(effectiveLocation) ||
        'Detected Current Location';

      const history = skipLocalSave ? [] : readSituations();
      const relatedHistory = clientRelatedHistory
        ? clientRelatedHistory.slice(0, 5)
        : history
            .filter((h) => {
              const sameCity =
                effectiveLocation.city &&
                h.location.city &&
                h.location.city.toLowerCase() === effectiveLocation.city.toLowerCase();
              const sameArea =
                effectiveLocation.area &&
                h.location.area &&
                h.location.area.toLowerCase() === effectiveLocation.area.toLowerCase();
              return sameCity || sameArea;
            })
            .slice(0, 5)
            .map((h) => ({
              date: h.createdAt,
              category: h.category,
              title: h.title,
              riskLevel: h.dangerPrediction.riskLevel,
              summary: h.overviewSummary,
            }));

      // Step 1: Google Search Grounding for live local news, alerts, and hazard context
      let searchContextSummary = 'No live web search results retrieved.';
      const groundingSources: GroundingSource[] = [];

      try {
        const searchPrompt = `Retrieve current verified news, official public alerts, severe weather advisories, infrastructure disruptions, and local geographical hazard context for:
Location: ${locationDisplay}
Coordinates: ${effectiveLocation.latitude ?? 'unknown'}, ${effectiveLocation.longitude ?? 'unknown'}
Situation Category: ${category}
User Context: ${description}
Current Date: ${new Date().toISOString().slice(0, 10)}

Summarize only verified public information, official warnings, recent local events, and geographic hazard traits (flood zones, seismic zones, coastal exposure, industrial corridors, road corridors). Clearly note if no active official emergency alerts are found.`;

        const searchResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        if (searchResponse.text) {
          searchContextSummary = searchResponse.text;
        }

        const chunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(chunks)) {
          const seen = new Set<string>();
          for (const chunk of chunks) {
            const uri = chunk?.web?.uri;
            const title = chunk?.web?.title;
            if (uri && !seen.has(uri)) {
              seen.add(uri);
              groundingSources.push({ title: title || uri, uri });
            }
          }
        }
      } catch (searchErr) {
        searchContextSummary = `Live web search fallback note: ${
          searchErr instanceof Error ? searchErr.message : String(searchErr)
        }`;
      }

      // Step 2: Multimodal parts for uploaded photographs and documents
      const contentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      const attachmentSummaries: string[] = [];

      for (const att of attachments.slice(0, 5)) {
        if (att.extractedText) {
          attachmentSummaries.push(`Document "${att.name}" (${att.mimeType}):\n${att.extractedText.slice(0, 8000)}`);
        } else if (att.base64Data && att.mimeType) {
          contentParts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64Data,
            },
          });
          attachmentSummaries.push(`Attached visual/binary file: "${att.name}" (${att.mimeType})`);
        }
      }

      const verifiedNearbyPlaces = areaTelemetry?.saferPlaces || [];

      const synthesisPrompt = `Perform a comprehensive real-time SITUATION AI location safety and intelligence assessment using ONLY the actual location and verified telemetry below.

=== USER'S ACTUAL TARGET LOCATION ===
Country: ${effectiveLocation.country || 'Unspecified'}
State / Province: ${effectiveLocation.state || 'Unspecified'}
City: ${effectiveLocation.city || 'Unspecified'}
Area / Neighborhood: ${effectiveLocation.area || 'Unspecified'}
Street / Specific Location: ${effectiveLocation.street || 'Unspecified'}
Resolved Formatted Address: ${locationDisplay}
GPS Coordinates: ${effectiveLocation.latitude ?? 'N/A'}, ${effectiveLocation.longitude ?? 'N/A'}
GPS Accuracy: ${effectiveLocation.accuracyMeters ? `±${effectiveLocation.accuracyMeters} meters` : 'Manual / Geocoded'}

=== REPORTED SITUATION ===
Category: ${category}
Description: ${description}

=== REAL-TIME ENVIRONMENTAL & GEOGRAPHICAL TELEMETRY (Google Maps Platform) ===
Elevation: ${areaTelemetry?.elevation ? `${areaTelemetry.elevation.meters.toFixed(1)} meters above sea level` : 'Unavailable'}
Geocoded Place Types: ${areaTelemetry?.geocoded?.types?.join(', ') || 'Unavailable'}
Current Weather: ${areaTelemetry?.weather ? JSON.stringify(areaTelemetry.weather) : 'Unavailable'}
Official Weather Alerts: ${areaTelemetry?.weatherAlerts?.length ? JSON.stringify(areaTelemetry.weatherAlerts) : 'None returned from weather alerts feed'}
Air Quality (AQI & Pollutants): ${areaTelemetry?.airQuality ? JSON.stringify(areaTelemetry.airQuality) : 'Unavailable'}

=== VERIFIED NEARBY PLACES (Google Places API New — use ONLY these for recommendedSaferLocations) ===
${verifiedNearbyPlaces.length ? JSON.stringify(verifiedNearbyPlaces) : 'No nearby places returned from Places API.'}

=== LIVE WEB NEWS, PUBLIC ALERTS & GEOGRAPHICAL SEARCH FINDINGS ===
${searchContextSummary}

=== HISTORICAL SITUATION RECORDS IN THIS AREA ===
${relatedHistory.length ? JSON.stringify(relatedHistory) : 'No prior situation reports logged in this platform for this area yet.'}

=== UPLOADED PHOTOGRAPHS / DOCUMENTS ===
${attachmentSummaries.length ? attachmentSummaries.join('\n\n') : 'None provided.'}

=== MANDATORY ANALYTICAL DIRECTIVES ===
1. Evaluate whether the user's current location may be unsafe right now, set safetyStatus to one of "SAFE / LOW RISK", "POTENTIALLY UNSAFE", or "UNSAFE — IMMEDIATE CAUTION", and explain clearly in locationSafetySummary.
2. Answer all 8 core intelligence questions thoroughly.
3. Epistemic Rigor: Strictly separate verifiedFacts, assumptions, and aiPredictions (never present predictions as confirmed events).
4. Danger Prediction: Classify overall risk strictly as "LOW RISK", "MEDIUM RISK", or "HIGH RISK" with supportingEvidence, possibleConsequences, recommendedPrecautions, aiConfidencePercent (15-98), aiConfidenceLabel, confidenceRationale, historicalComparison, and unusualChangesDetected.
5. Recommended Safer Locations Nearby: Select up to 5 most suitable verified places STRICTLY from VERIFIED NEARBY PLACES above using their exact placeId and placeName. Explain why each place is safer given the hazards and elevation delta (e.g., higher ground, indoor medical/civic shelter, open space). If VERIFIED NEARBY PLACES is empty, return an empty array—NEVER invent place names.
6. Action Plan: Provide 4-7 immediate and short-term steps the user should take right now.`;

      contentParts.push({ text: synthesisPrompt });

      const analysisResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: contentParts },
        config: {
          systemInstruction:
            'You are SITUATION AI, a real-time location-based safety and intelligence analyst. You combine verified GPS coordinates, live weather, official alerts, air quality, terrain elevation, live web search, and verified Google Places data to tell users whether their current location may be unsafe, why, which nearby verified locations are safer, and what immediate actions to take. Never invent coordinates or place names.',
          responseMimeType: 'application/json',
          responseSchema: situationResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      });

      const rawText = (analysisResponse.text ?? '').trim();
      if (!rawText) {
        throw new Error('The intelligence engine returned an empty response.');
      }

      const parsed = JSON.parse(rawText);
      const rawRisk = String(parsed.dangerPrediction?.riskLevel || 'MEDIUM RISK').toUpperCase();
      const normalizedRisk: 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK' =
        rawRisk === 'LOW RISK' || rawRisk === 'HIGH RISK' ? rawRisk : 'MEDIUM RISK';

      const rawSafety = String(parsed.safetyStatus || '').toUpperCase();
      const normalizedSafety: LocationSafetyStatus =
        rawSafety.includes('UNSAFE — IMMEDIATE') || rawSafety.includes('IMMEDIATE')
          ? 'UNSAFE — IMMEDIATE CAUTION'
          : rawSafety.includes('POTENTIALLY')
          ? 'POTENTIALLY UNSAFE'
          : normalizedRisk === 'HIGH RISK'
          ? 'UNSAFE — IMMEDIATE CAUTION'
          : normalizedRisk === 'MEDIUM RISK'
          ? 'POTENTIALLY UNSAFE'
          : 'SAFE / LOW RISK';

      const definitions: Record<'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK', string> = {
        'LOW RISK': 'No significant danger indicators identified in the available information.',
        'MEDIUM RISK': 'Potential hazards exist and require attention.',
        'HIGH RISK': 'Serious warning signs require immediate attention and appropriate professional assistance.',
      };

      const rawConfLabel = parsed.dangerPrediction?.aiConfidenceLabel;
      const normalizedConfLabel: 'Low' | 'Moderate' | 'High' =
        rawConfLabel === 'Low' || rawConfLabel === 'High' ? rawConfLabel : 'Moderate';

      // Enrich recommendedSaferLocations strictly against verified Places API results
      const placeById = new globalThis.Map<string, SaferPlaceCandidate>(
        verifiedNearbyPlaces.map((p) => [p.id, p])
      );
      const placeByName = new globalThis.Map<string, SaferPlaceCandidate>(
        verifiedNearbyPlaces.map((p) => [p.name.toLowerCase(), p])
      );

      const recommendedSaferLocations: RecommendedSaferLocation[] = [];
      if (Array.isArray(parsed.recommendedSaferLocations)) {
        for (const rec of parsed.recommendedSaferLocations) {
          const match =
            placeById.get(String(rec.placeId || '')) ||
            placeByName.get(String(rec.placeName || '').toLowerCase());
          if (match) {
            recommendedSaferLocations.push({
              placeId: match.id,
              placeName: match.name,
              category: match.primaryType,
              formattedAddress: match.formattedAddress,
              distanceMeters: match.distanceMeters,
              elevationDeltaMeters: match.elevationDeltaMeters,
              whySaferHere: String(rec.whySaferHere || ''),
              directionsUri: match.directionsUri,
              lat: match.lat,
              lng: match.lng,
            });
          }
        }
      }

      // Fallback to top verified candidates if AI returned empty while Places API found facilities
      if (recommendedSaferLocations.length === 0 && verifiedNearbyPlaces.length > 0) {
        for (const match of verifiedNearbyPlaces.slice(0, 4)) {
          recommendedSaferLocations.push({
            placeId: match.id,
            placeName: match.name,
            category: match.primaryType,
            formattedAddress: match.formattedAddress,
            distanceMeters: match.distanceMeters,
            elevationDeltaMeters: match.elevationDeltaMeters,
            whySaferHere: `Verified nearby ${match.primaryType.toLowerCase()} located ${(match.distanceMeters / 1000).toFixed(2)} km away.`,
            directionsUri: match.directionsUri,
            lat: match.lat,
            lng: match.lng,
          });
        }
      }

      const result: SituationAnalysisResult = {
        id: `sit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        title: parsed.title || `${category} — ${locationDisplay}`,
        category,
        location: effectiveLocation,
        userDescription: description,
        attachmentNames: attachments.map((a) => a.name),
        safetyStatus: normalizedSafety,
        locationSafetySummary: parsed.locationSafetySummary || parsed.overviewSummary || '',
        overviewSummary: parsed.overviewSummary || '',
        eightQuestions: parsed.eightQuestions,
        epistemicBreakdown: parsed.epistemicBreakdown,
        dangerPrediction: {
          ...parsed.dangerPrediction,
          riskLevel: normalizedRisk,
          classificationDefinition: definitions[normalizedRisk],
          aiConfidencePercent: Math.max(
            10,
            Math.min(99, Math.round(Number(parsed.dangerPrediction?.aiConfidencePercent ?? 65)))
          ),
          aiConfidenceLabel: normalizedConfLabel,
        },
        areaIntelligence: parsed.areaIntelligence,
        recommendedSaferLocations,
        intelligentSuggestions: Array.isArray(parsed.intelligentSuggestions)
          ? parsed.intelligentSuggestions
          : [],
        actionPlan: Array.isArray(parsed.actionPlan)
          ? parsed.actionPlan.map((step: any, idx: number) => ({
              stepNumber: Number(step.stepNumber ?? idx + 1),
              action: String(step.action || ''),
              priority:
                step.priority === 'Immediate' || step.priority === 'Preventive'
                  ? step.priority
                  : 'Short-Term',
              timeframe: String(step.timeframe || 'As soon as possible'),
              targetAudience: String(step.targetAudience || 'User & Nearby Occupants'),
            }))
          : [],
        groundingSources,
        areaTelemetry,
      };

      if (skipLocalSave) {
        res.json({ analysis: result });
      } else {
        const updated = [result, ...history].slice(0, 50);
        writeSituations(updated);
        res.json({ analysis: result, situations: updated });
      }
    } catch (err: any) {
      console.error('Situation analysis error:', err);
      const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
      const message =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred during situation analysis.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SITUATION AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
