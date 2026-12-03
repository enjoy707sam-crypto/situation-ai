import { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, Layers, Loader2, MapPin, Navigation } from 'lucide-react';
import type {
  RecommendedSaferLocation,
  RiskLevel,
  SaferPlaceCandidate,
  SituationAnalysisResult,
} from '../types/situation';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

interface AreaMapPanelProps {
  center: { lat: number; lng: number } | null;
  accuracyMeters?: number | null;
  activeTitle?: string;
  activeAddress?: string;
  activeRiskLevel?: RiskLevel;
  saferLocations?: Array<RecommendedSaferLocation | SaferPlaceCandidate>;
  historicalReports?: SituationAnalysisResult[];
  onMapSelectCoordinates?: (lat: number, lng: number) => void;
  onSelectHistoricalReport?: (report: SituationAnalysisResult) => void;
  onDetectLocation?: () => void;
  isDetectingLocation?: boolean;
  heightClass?: string;
}

function getPinColors(risk?: RiskLevel) {
  if (risk === 'HIGH RISK') {
    return { background: '#FF3B4A', borderColor: '#B91C1C', glyphColor: '#F5F8FF' };
  }
  if (risk === 'MEDIUM RISK') {
    return { background: '#FFC247', borderColor: '#B45309', glyphColor: '#07111F' };
  }
  if (risk === 'LOW RISK') {
    return { background: '#00C878', borderColor: '#047857', glyphColor: '#07111F' };
  }
  return { background: '#168BFF', borderColor: '#1D4ED8', glyphColor: '#F5F8FF' };
}

function MapCameraSync({ center }: { center: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (map && center) {
      map.panTo(center);
      if ((map.getZoom() ?? 0) < 12) {
        map.setZoom(14);
      }
    }
  }, [map, center]);
  return null;
}

function ActiveLocationMarker({
  position,
  accuracyMeters,
  title,
  address,
  riskLevel,
}: {
  position: { lat: number; lng: number };
  accuracyMeters?: number | null;
  title: string;
  address?: string;
  riskLevel?: RiskLevel;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);
  const colors = getPinColors(riskLevel);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={title}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Pin
          background={colors.background}
          borderColor={colors.borderColor}
          glyphColor={colors.glyphColor}
          scale={1.2}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900 space-y-1">
            <p className="font-semibold text-sm leading-snug">{title}</p>
            {address && <p className="text-xs text-slate-600">{address}</p>}
            {accuracyMeters && (
              <p className="text-xs font-mono tabular-nums text-slate-500">
                GPS accuracy: ±{Math.round(accuracyMeters)} m
              </p>
            )}
            {riskLevel && <p className="text-xs font-semibold text-slate-800">{riskLevel}</p>}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function SaferPlaceMarker({
  place,
}: {
  place: RecommendedSaferLocation | SaferPlaceCandidate;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  if (place.lat == null || place.lng == null) return null;

  const title = 'placeName' in place ? place.placeName : place.name;
  const category = 'category' in place ? place.category : place.primaryType;
  const why = 'whySaferHere' in place ? place.whySaferHere : undefined;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        title={`Safer Location: ${title}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Pin
          background="#00D4FF"
          borderColor="#0E7490"
          glyphColor="#07111F"
          glyphText="S"
          scale={1.0}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <p className="text-[11px] font-semibold text-teal-800">
              Safer Location · {category}
            </p>
            <p className="font-semibold text-sm leading-snug">{title}</p>
            <p className="text-xs text-slate-600">{place.formattedAddress}</p>
            <p className="text-xs font-mono tabular-nums text-slate-600">
              {(place.distanceMeters / 1000).toFixed(2)} km away
              {typeof place.elevationDeltaMeters === 'number'
                ? ` · ${place.elevationDeltaMeters >= 0 ? '+' : ''}${place.elevationDeltaMeters.toFixed(1)} m elevation`
                : ''}
            </p>
            {why && <p className="text-xs text-slate-700 leading-snug">{why}</p>}
            {place.directionsUri && (
              <a
                href={place.directionsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 underline pt-0.5"
              >
                <span>Open Directions</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function HistoricalReportMarker({
  report,
  onSelect,
}: {
  report: SituationAnalysisResult;
  onSelect?: (report: SituationAnalysisResult) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const lat = report.location.latitude;
  const lng = report.location.longitude;
  if (lat === null || lng === null) return null;

  const colors = getPinColors(report.dangerPrediction.riskLevel);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat, lng }}
        title={report.title}
        onClick={() => setOpen(true)}
      >
        <Pin
          background={colors.background}
          borderColor={colors.borderColor}
          glyphColor={colors.glyphColor}
          scale={0.8}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900">
            <p className="text-xs font-semibold text-slate-500">{report.category}</p>
            <p className="font-semibold text-sm leading-snug mt-0.5">{report.title}</p>
            <p className="text-xs text-slate-600 mt-1">
              {report.dangerPrediction.riskLevel} · {report.dangerPrediction.aiConfidencePercent}% confidence
            </p>
            {onSelect && (
              <button
                type="button"
                onClick={() => {
                  onSelect(report);
                  setOpen(false);
                }}
                className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-900 underline"
              >
                Open report in dashboard
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function InnerMap({
  center,
  accuracyMeters,
  activeTitle,
  activeAddress,
  activeRiskLevel,
  saferLocations = [],
  historicalReports = [],
  onMapSelectCoordinates,
  onSelectHistoricalReport,
  onDetectLocation,
  isDetectingLocation,
  heightClass = 'h-[400px]',
}: AreaMapPanelProps) {
  const status = useApiLoadingStatus();
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'terrain' | 'hybrid'>('roadmap');

  const handleMapClick = useCallback(
    (ev: { detail: { latLng: { lat: number; lng: number } | null } }) => {
      if (ev.detail.latLng && onMapSelectCoordinates) {
        onMapSelectCoordinates(
          Number(ev.detail.latLng.lat.toFixed(6)),
          Number(ev.detail.latLng.lng.toFixed(6))
        );
      }
    },
    [onMapSelectCoordinates]
  );

  if (!center) {
    return (
      <div
        className={`${heightClass} w-full rounded-lg border border-[#1E334F] bg-[#0D1B2A] flex flex-col items-center justify-center p-6 text-center space-y-3`}
      >
        <MapPin className="w-7 h-7 text-[#00D4FF]" />
        <div className="space-y-1 max-w-md">
          <p className="text-sm font-semibold text-[#F5F8FF]">
            Waiting for your real location
          </p>
          <p className="text-xs text-[#A8B5C7] leading-relaxed">
            SITUATION AI never uses random or placeholder locations. Grant browser location access or enter your real address to load the interactive map and nearby safer places.
          </p>
        </div>
        {onDetectLocation && (
          <button
            type="button"
            onClick={onDetectLocation}
            disabled={isDetectingLocation}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {isDetectingLocation ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            <span>DETECT MY CURRENT LOCATION</span>
          </button>
        )}
      </div>
    );
  }

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        className={`${heightClass} w-full rounded-lg border border-[#1E334F] bg-[#0D1B2A] flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-6 h-6 text-[#00D4FF] mb-2" />
        <p className="text-sm font-semibold text-[#F5F8FF]">Interactive map unavailable</p>
        <p className="text-xs text-[#A8B5C7] mt-1 max-w-md">
          Unable to load Google Maps tiles right now. Live location telemetry and AI safety analysis remain active.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#A8B5C7]">
          <Compass className="w-4 h-4 text-[#00D4FF] shrink-0" />
          <span className="truncate max-w-md">
            {activeAddress || 'Active location locked'}
            {accuracyMeters ? ` · ±${Math.round(accuracyMeters)} m accuracy` : ''}
          </span>
          {saferLocations.length > 0 && (
            <span className="text-[#00D4FF] font-medium whitespace-nowrap">
              · {saferLocations.length} safer place{saferLocations.length > 1 ? 's' : ''} pinned
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#0D1B2A] rounded-lg border border-[#1E334F]">
          <Layers className="w-3.5 h-3.5 text-[#A8B5C7] ml-1.5 mr-1 shrink-0" />
          {(['roadmap', 'terrain', 'hybrid'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapTypeId(mode)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                mapTypeId === mode
                  ? 'bg-[#168BFF] text-[#F5F8FF]'
                  : 'text-[#A8B5C7] hover:text-[#F5F8FF]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className={`${heightClass} w-full rounded-lg overflow-hidden border border-[#1E334F] bg-[#0D1B2A]`}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={center}
          defaultZoom={14}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          streetViewControl={false}
          fullscreenControl={true}
          mapTypeControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          <MapCameraSync center={center} />
          <ActiveLocationMarker
            position={center}
            accuracyMeters={accuracyMeters}
            title={activeTitle || 'Your Current Location'}
            address={activeAddress}
            riskLevel={activeRiskLevel}
          />
          {saferLocations.map((place, idx) => (
            <SaferPlaceMarker
              key={('id' in place ? place.id : place.placeId) || `safe_${idx}`}
              place={place}
            />
          ))}
          {historicalReports.map((rep) => (
            <HistoricalReportMarker
              key={rep.id}
              report={rep}
              onSelect={onSelectHistoricalReport}
            />
          ))}
        </GoogleMap>
      </div>
    </div>
  );
}

export function AreaMapPanel(props: AreaMapPanelProps) {
  if (!MAPS_API_KEY) {
    return (
      <div
        className={`${props.heightClass || 'h-[400px]'} w-full rounded-lg border border-[#1E334F] bg-[#0D1B2A] flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-6 h-6 text-[#00D4FF] mb-2" />
        <p className="text-sm font-semibold text-[#F5F8FF]">Google Maps key not detected</p>
        <p className="text-xs text-[#A8B5C7] mt-1 max-w-md">
          Configure VITE_GOOGLE_MAPS_API_KEY in environment secrets to enable interactive map rendering.
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['marker']}
      language="en"
      region="US"
    >
      <InnerMap {...props} />
    </APIProvider>
  );
}
