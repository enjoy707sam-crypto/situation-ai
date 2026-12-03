import {
  CloudRain,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Mountain,
  Navigation,
  ShieldCheck,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { AreaTelemetry, LocationInput, SituationAnalysisResult } from '../types/situation';
import { AreaMapPanel } from './AreaMapPanel';

interface AreaIntelligenceViewProps {
  location: LocationInput;
  onChangeLocation: (next: LocationInput) => void;
  telemetry: AreaTelemetry | null;
  isFetchingTelemetry: boolean;
  isDetectingLocation: boolean;
  gpsError: string | null;
  onDetectCurrentLocation: () => Promise<void>;
  onFetchTelemetry: (overrideLocation?: LocationInput) => Promise<void>;
  activeReport: SituationAnalysisResult | null;
  historicalReports: SituationAnalysisResult[];
  onSelectHistoricalReport: (report: SituationAnalysisResult) => void;
}

export function AreaIntelligenceView({
  location,
  onChangeLocation,
  telemetry,
  isFetchingTelemetry,
  isDetectingLocation,
  gpsError,
  onDetectCurrentLocation,
  onFetchTelemetry,
  activeReport,
  historicalReports,
  onSelectHistoricalReport,
}: AreaIntelligenceViewProps) {
  const handleField = (field: 'country' | 'state' | 'city' | 'area' | 'street', value: string) => {
    onChangeLocation({
      ...location,
      detectedViaGps: false,
      [field]: value,
    });
  };

  const handleMapSelect = async (lat: number, lng: number) => {
    const nextLoc: LocationInput = {
      ...location,
      latitude: lat,
      longitude: lng,
      accuracyMeters: null,
      detectedViaGps: false,
    };
    onChangeLocation(nextLoc);
    await onFetchTelemetry(nextLoc);
  };

  const mapCenter =
    location.latitude !== null && location.longitude !== null
      ? { lat: location.latitude, lng: location.longitude }
      : telemetry?.geocoded
      ? { lat: telemetry.geocoded.lat, lng: telemetry.geocoded.lng }
      : null;

  const saferLocations =
    activeReport?.recommendedSaferLocations?.length
      ? activeReport.recommendedSaferLocations
      : telemetry?.saferPlaces || [];

  const activeAreaIntel = activeReport?.areaIntelligence;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Real-Time Location Detection & Structured Entry */}
        <section className="xl:col-span-5 bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-5">
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-[#F5F8FF]">
                Real-Time Location Intelligence
              </h2>
              <p className="text-sm text-[#A8B5C7] mt-1">
                Detect your current location or enter your real address to inspect terrain, weather, alerts, air quality, and safer places nearby.
              </p>
            </div>

            <button
              type="button"
              onClick={onDetectCurrentLocation}
              disabled={isDetectingLocation}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {isDetectingLocation ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>DETECTING REAL-TIME LOCATION...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  <span>DETECT MY CURRENT LOCATION</span>
                </>
              )}
            </button>
          </div>

          {gpsError && (
            <p className="text-xs text-[#FF3B4A] bg-[#FF3B4A]/10 border border-[#FF3B4A]/30 rounded-lg px-3 py-2">
              {gpsError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">Country</label>
              <input
                type="text"
                value={location.country}
                onChange={(e) => handleField('country', e.target.value)}
                placeholder="Country"
                className="w-full px-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">
                State / Province
              </label>
              <input
                type="text"
                value={location.state}
                onChange={(e) => handleField('state', e.target.value)}
                placeholder="State or province"
                className="w-full px-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">City</label>
              <input
                type="text"
                value={location.city}
                onChange={(e) => handleField('city', e.target.value)}
                placeholder="City"
                className="w-full px-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">
                Area / District
              </label>
              <input
                type="text"
                value={location.area}
                onChange={(e) => handleField('area', e.target.value)}
                placeholder="Area or neighborhood"
                className="w-full px-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">
                Street or Specific Location
              </label>
              <input
                type="text"
                value={location.street}
                onChange={(e) => handleField('street', e.target.value)}
                placeholder="Street, intersection, or landmark"
                className="w-full px-3 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#A8B5C7]">
              {location.detectedViaGps && location.accuracyMeters
                ? `Location locked (±${Math.round(location.accuracyMeters)} m)`
                : 'Or click anywhere on the map to inspect a spot'}
            </span>
            <button
              type="button"
              onClick={() => onFetchTelemetry()}
              disabled={isFetchingTelemetry}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#168BFF]/15 border border-[#1E334F] hover:border-[#168BFF] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isFetchingTelemetry ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#00D4FF]" />
              ) : (
                <Compass className="w-4 h-4 text-[#00D4FF]" />
              )}
              <span>Scan Area</span>
            </button>
          </div>

          {telemetry?.geocoded && (
            <div className="pt-4 border-t border-[#1E334F] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#00D4FF]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Resolved Location</span>
              </div>
              <p className="text-sm text-[#F5F8FF] font-medium">
                {telemetry.geocoded.formattedAddress}
              </p>
              {telemetry.geocoded.plusCode && (
                <p className="text-xs text-[#A8B5C7] font-mono tabular-nums">
                  Plus Code {telemetry.geocoded.plusCode}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Interactive Google Map */}
        <section className="xl:col-span-7 bg-[#13243A] border border-[#1E334F] rounded-xl p-6">
          <AreaMapPanel
            center={mapCenter}
            accuracyMeters={location.accuracyMeters}
            activeTitle={
              activeReport?.title ||
              telemetry?.geocoded?.formattedAddress ||
              'Detected Location'
            }
            activeAddress={telemetry?.geocoded?.formattedAddress || location.formattedAddress}
            activeRiskLevel={activeReport?.dangerPrediction.riskLevel}
            saferLocations={saferLocations}
            historicalReports={historicalReports}
            onMapSelectCoordinates={handleMapSelect}
            onSelectHistoricalReport={onSelectHistoricalReport}
            onDetectLocation={onDetectCurrentLocation}
            isDetectingLocation={isDetectingLocation}
            heightClass="h-[440px]"
          />
        </section>
      </div>

      {/* Nearby Safer Locations */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1E334F]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#00C878] shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-[#F5F8FF]">
                Verified Safer Locations Nearby
              </h3>
              <p className="text-sm text-[#A8B5C7] mt-0.5">
                Real nearby hospitals, civic shelters, emergency stations, schools, and open parks ranked by distance and elevation.
              </p>
            </div>
          </div>
        </div>

        {saferLocations.length === 0 ? (
          <p className="text-sm text-[#A8B5C7]">
            Detect your current location or scan an area to discover verified safer facilities nearby.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {saferLocations.slice(0, 6).map((place, idx) => {
              const name = 'placeName' in place ? place.placeName : place.name;
              const category = 'category' in place ? place.category : place.primaryType;
              const why = 'whySaferHere' in place ? place.whySaferHere : undefined;
              return (
                <div
                  key={('id' in place ? place.id : place.placeId) || `place_${idx}`}
                  className="bg-[#0D1B2A] border border-[#1E334F] rounded-lg p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A8B5C7]">
                      <span className="font-medium text-[#00D4FF]">{category}</span>
                      <span className="font-mono tabular-nums text-[#F5F8FF]">
                        {(place.distanceMeters / 1000).toFixed(2)} km
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#F5F8FF]">{name}</h4>
                    <p className="text-xs text-[#A8B5C7]">{place.formattedAddress}</p>
                    {typeof place.elevationDeltaMeters === 'number' && (
                      <p className="text-xs font-mono tabular-nums text-[#00C878]">
                        Elevation vs. you: {place.elevationDeltaMeters >= 0 ? '+' : ''}
                        {place.elevationDeltaMeters.toFixed(1)} m
                        {place.elevationDeltaMeters >= 2 ? ' (higher ground)' : ''}
                      </p>
                    )}
                    {why && <p className="text-xs text-[#A8B5C7] leading-relaxed pt-1">{why}</p>}
                  </div>
                  {place.directionsUri && (
                    <a
                      href={place.directionsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] pt-2 border-t border-[#1E334F]"
                    >
                      <span>Open Directions in Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Real-time Environmental & Geographical Telemetry Row */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1E334F]">
          <div>
            <h3 className="text-base font-semibold text-[#F5F8FF]">
              Live Environmental & Geographical Telemetry
            </h3>
            <p className="text-sm text-[#A8B5C7] mt-0.5">
              Direct readings from Weather, Public Alerts, Air Quality, and Elevation services.
            </p>
          </div>
          {telemetry?.weather?.observedAt && (
            <span className="text-xs font-mono tabular-nums text-[#A8B5C7]">
              Observed {new Date(telemetry.weather.observedAt).toLocaleString()}
              {telemetry.weather.timeZoneId ? ` · ${telemetry.weather.timeZoneId}` : ''}
            </span>
          )}
        </div>

        {!telemetry ? (
          <div className="py-10 text-center">
            <p className="text-sm text-[#A8B5C7]">
              No telemetry loaded yet. Click DETECT MY CURRENT LOCATION or enter your address to scan conditions.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#1E334F]">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 py-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#A8B5C7]">
                  <Thermometer className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Current Weather</span>
                </div>
                {telemetry.weather ? (
                  <>
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F8FF]">
                      {telemetry.weather.temperatureC.toFixed(1)}°C
                    </p>
                    <p className="text-sm text-[#F5F8FF]/90">{telemetry.weather.conditionText}</p>
                    <p className="text-xs text-[#A8B5C7] tabular-nums">
                      Humidity {telemetry.weather.humidityPercent}%
                      {typeof telemetry.weather.tempChange24hC === 'number'
                        ? ` · 24h delta ${telemetry.weather.tempChange24hC > 0 ? '+' : ''}${telemetry.weather.tempChange24hC.toFixed(1)}°C`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#A8B5C7]">Weather feed unavailable</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#A8B5C7]">
                  <CloudRain className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Precipitation & Wind</span>
                </div>
                {telemetry.weather ? (
                  <>
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F8FF]">
                      {telemetry.weather.precipitationProbability}%
                    </p>
                    <p className="text-sm text-[#F5F8FF]/90">
                      Rain chance · Wind {telemetry.weather.windKph} km/h
                    </p>
                    <p className="text-xs text-[#A8B5C7] tabular-nums">
                      {typeof telemetry.weather.past24hPrecipMm === 'number'
                        ? `Past 24h rain: ${telemetry.weather.past24hPrecipMm} mm`
                        : 'Past 24h rain: N/A'}
                      {typeof telemetry.weather.thunderstormProbability === 'number'
                        ? ` · Storm prob: ${telemetry.weather.thunderstormProbability}%`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#A8B5C7]">Precipitation data unavailable</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#A8B5C7]">
                  <Wind className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Air Quality Index</span>
                </div>
                {telemetry.airQuality ? (
                  <>
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F8FF]">
                      {telemetry.airQuality.aqi}{' '}
                      <span className="text-xs font-sans font-normal text-[#A8B5C7]">UAQI</span>
                    </p>
                    <p className="text-sm text-[#F5F8FF]/90">{telemetry.airQuality.category}</p>
                    <p className="text-xs text-[#A8B5C7]">
                      Dominant pollutant: {telemetry.airQuality.dominantPollutant.toUpperCase()}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#A8B5C7]">Air quality feed unavailable</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#A8B5C7]">
                  <Mountain className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Terrain Elevation</span>
                </div>
                {telemetry.elevation ? (
                  <>
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F8FF]">
                      {telemetry.elevation.meters.toFixed(1)} m
                    </p>
                    <p className="text-sm text-[#F5F8FF]/90">
                      {telemetry.elevation.meters < 10
                        ? 'Low-lying / Coastal elevation'
                        : telemetry.elevation.meters > 500
                        ? 'Elevated / Upland terrain'
                        : 'Moderate inland elevation'}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#A8B5C7]">Elevation unavailable</p>
                )}
              </div>
            </div>

            {telemetry.airQuality?.pollutants && telemetry.airQuality.pollutants.length > 0 && (
              <div className="py-4 space-y-2">
                <p className="text-xs font-medium text-[#A8B5C7]">
                  Measured Pollutant Concentrations
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#A8B5C7]">
                  {telemetry.airQuality.pollutants.map((p) => (
                    <span key={p.code} className="font-mono tabular-nums">
                      <strong className="font-sans font-semibold text-[#F5F8FF]">
                        {p.displayName}:
                      </strong>{' '}
                      {p.value} {p.units.toLowerCase().replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
                {telemetry.airQuality.healthRecommendation && (
                  <p className="text-xs text-[#A8B5C7] pt-1">
                    {telemetry.airQuality.healthRecommendation}
                  </p>
                )}
              </div>
            )}

            <div className="py-4 space-y-3">
              <p className="text-xs font-medium text-[#A8B5C7]">
                Active Official Public Weather Alerts ({telemetry.weatherAlerts.length})
              </p>
              {telemetry.weatherAlerts.length === 0 ? (
                <p className="text-sm text-[#A8B5C7]">
                  No active official severe weather alerts reported for this location at this time.
                </p>
              ) : (
                <div className="space-y-3">
                  {telemetry.weatherAlerts.map((alert) => (
                    <div
                      key={alert.alertId || alert.title}
                      className="border border-[#FFC247]/40 bg-[#FFC247]/10 rounded-lg p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#F5F8FF]">{alert.title}</h4>
                        <span className="text-xs font-medium text-[#FFC247]">
                          {[alert.severity, alert.urgency, alert.certainty].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      {alert.areaName && (
                        <p className="text-xs text-[#A8B5C7]">Affected area: {alert.areaName}</p>
                      )}
                      {alert.description && (
                        <p className="text-sm text-[#F5F8FF]/90 leading-relaxed">{alert.description}</p>
                      )}
                      {alert.instructions && alert.instructions.length > 0 && (
                        <ul className="list-disc list-inside text-xs text-[#A8B5C7] space-y-1">
                          {alert.instructions.map((inst, i) => (
                            <li key={i}>{inst}</li>
                          ))}
                        </ul>
                      )}
                      {alert.dataSource && (
                        <p className="text-xs text-[#A8B5C7] pt-1">
                          Source:{' '}
                          <a
                            href={alert.dataSource.authorityUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 underline font-medium text-[#00D4FF] hover:text-[#168BFF]"
                          >
                            <span>{alert.dataSource.name}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* AI Area Geographical Classification */}
      <section className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#F5F8FF]">
            AI Geographical & Area Profile
          </h3>
          <p className="text-sm text-[#A8B5C7] mt-0.5">
            Analysed explanation of area type, terrain behavior, and infrastructure exposure.
          </p>
        </div>

        {!activeAreaIntel ? (
          <p className="text-sm text-[#A8B5C7]">
            Run a Situation Analysis for your detected or entered location to generate a detailed AI geographical profile, drainage analysis, and local infrastructure vulnerability breakdown.
          </p>
        ) : (
          <div className="divide-y divide-[#1E334F]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5">
              <div>
                <p className="text-xs font-medium text-[#00D4FF]">What Type of Area Is This?</p>
                <p className="text-base font-semibold text-[#F5F8FF] mt-1">
                  {activeAreaIntel.areaClassification}
                </p>
                <p className="text-sm text-[#A8B5C7] leading-relaxed mt-2">
                  {activeAreaIntel.geographicalProfile}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#00D4FF]">
                  Terrain, Elevation & Drainage Profile
                </p>
                <p className="text-sm text-[#A8B5C7] leading-relaxed mt-1">
                  {activeAreaIntel.terrainAndDrainageNotes}
                </p>
                <p className="text-xs font-medium text-[#00D4FF] mt-4">
                  Local Preparedness Context
                </p>
                <p className="text-sm text-[#A8B5C7] leading-relaxed mt-1">
                  {activeAreaIntel.localPreparednessContext}
                </p>
              </div>
            </div>
            <div className="pt-4">
              <p className="text-xs font-medium text-[#A8B5C7] mb-2">
                Key Infrastructure & Area Vulnerabilities
              </p>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-sm text-[#F5F8FF]/90">
                {activeAreaIntel.infrastructureVulnerabilities.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#FF8A32] mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
