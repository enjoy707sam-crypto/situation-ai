import { useRef } from 'react';
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Navigation,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import {
  SITUATION_CATEGORIES,
  type LocationInput,
  type UploadedAttachment,
} from '../types/situation';

interface SituationComposerProps {
  location: LocationInput;
  onChangeLocation: (loc: LocationInput) => void;
  category: string;
  onChangeCategory: (cat: string) => void;
  description: string;
  onChangeDescription: (desc: string) => void;
  attachments: UploadedAttachment[];
  onChangeAttachments: (atts: UploadedAttachment[]) => void;
  isDetectingLocation: boolean;
  gpsError: string | null;
  onDetectCurrentLocation: () => Promise<void>;
  isAnalyzing: boolean;
  error: string | null;
  onSubmit: () => Promise<void>;
  onClose?: () => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

export function SituationComposer({
  location,
  onChangeLocation,
  category,
  onChangeCategory,
  description,
  onChangeDescription,
  attachments,
  onChangeAttachments,
  isDetectingLocation,
  gpsError,
  onDetectCurrentLocation,
  isAnalyzing,
  error,
  onSubmit,
  onClose,
}: SituationComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleField = (field: 'country' | 'state' | 'city' | 'area' | 'street', val: string) => {
    onChangeLocation({ ...location, detectedViaGps: false, [field]: val });
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const next: UploadedAttachment[] = [...attachments];

    for (const file of Array.from(fileList).slice(0, 5 - attachments.length)) {
      const isText =
        file.type.startsWith('text/') ||
        file.name.endsWith('.txt') ||
        file.name.endsWith('.csv') ||
        file.name.endsWith('.md') ||
        file.name.endsWith('.json');

      const base64Data = await readFileAsBase64(file);
      const extractedText = isText ? await readFileAsText(file) : undefined;
      const previewUrl = file.type.startsWith('image/')
        ? URL.createObjectURL(file)
        : undefined;

      next.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        base64Data,
        previewUrl,
        extractedText,
      });
    }

    onChangeAttachments(next);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (id: string) => {
    onChangeAttachments(attachments.filter((a) => a.id !== id));
  };

  const hasDetectedLocation =
    location.latitude !== null && location.longitude !== null;

  return (
    <div className="bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#1E334F] pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[#F5F8FF]">
            Real-Time Location Safety & Situation Assessment
          </h2>
          <p className="text-sm text-[#A8B5C7] mt-0.5">
            Detect your current location or enter your real address to evaluate safety hazards and locate verified safer places nearby.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close intake form"
            className="p-2 text-[#A8B5C7] hover:text-[#F5F8FF] hover:bg-[#0D1B2A] rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Real-Time Location Detection Bar */}
      <div className="bg-[#0D1B2A] border border-[#1E334F] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F8FF]">
            {location.detectedViaGps && hasDetectedLocation ? (
              <CheckCircle2 className="w-4 h-4 text-[#00C878] shrink-0" />
            ) : (
              <MapPin className="w-4 h-4 text-[#00D4FF] shrink-0" />
            )}
            <span>
              {location.detectedViaGps && hasDetectedLocation
                ? 'Current Location Detected'
                : 'Step 1: Detect or Enter Your Actual Location'}
            </span>
          </div>
          <p className="text-xs text-[#A8B5C7]">
            {hasDetectedLocation
              ? `${location.formattedAddress || 'Current location locked'}${
                  location.accuracyMeters ? ` (±${Math.round(location.accuracyMeters)} m)` : ''
                }`
              : 'Uses browser Geolocation to detect your real location and approximate street, area, city, and country.'}
          </p>
          {gpsError && <p className="text-xs text-[#FF3B4A] font-medium pt-0.5">{gpsError}</p>}
        </div>

        <button
          type="button"
          onClick={onDetectCurrentLocation}
          disabled={isDetectingLocation}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isDetectingLocation ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>DETECTING LOCATION...</span>
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4" />
              <span>DETECT MY CURRENT LOCATION</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Location Fields */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
              <MapPin className="w-3.5 h-3.5 text-[#00D4FF]" />
              Location Details (Auto-filled or Manual)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">State / Region</label>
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
              <label className="block text-xs font-medium text-[#A8B5C7] mb-1">Area / District</label>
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
        </div>

        {/* Right: Situation Description & Multimodal Evidence */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#F5F8FF] mb-1.5">
              Assessment Focus / Situation Category
            </label>
            <select
              value={category}
              onChange={(e) => onChangeCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#F5F8FF] bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF]"
            >
              {SITUATION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#0D1B2A] text-[#F5F8FF]">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#F5F8FF] mb-1.5">
              Observed Conditions or Specific Concern (Optional)
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => onChangeDescription(e.target.value)}
              placeholder="Leave blank for a full automated safety check of your detected location, or describe visible hazards (flooding, smoke, traffic incident, storm damage, power outage)..."
              className="w-full px-3 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#A8B5C7]/50 bg-[#0D1B2A] border border-[#1E334F] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#168BFF]/25 focus:border-[#168BFF] resize-y"
            />
          </div>

          {/* Evidence Upload */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F5F8FF]">
                Photographs & Documents (Optional, up to 5 files)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.txt,.csv,.md,.json"
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={attachments.length >= 5}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#168BFF]/15 border border-[#1E334F] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Paperclip className="w-3.5 h-3.5 text-[#00D4FF]" />
                <span>Attach Photo or Document</span>
              </button>
            </div>

            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 border border-[#1E334F] rounded-lg bg-[#0D1B2A]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="w-9 h-9 rounded object-cover border border-[#1E334F] shrink-0"
                        />
                      ) : att.mimeType.startsWith('image/') ? (
                        <ImageIcon className="w-5 h-5 text-[#00D4FF] shrink-0" />
                      ) : (
                        <FileText className="w-5 h-5 text-[#00D4FF] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F5F8FF] truncate">{att.name}</p>
                        <p className="text-[11px] font-mono tabular-nums text-[#A8B5C7]">
                          {(att.sizeBytes / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="p-1 text-[#A8B5C7] hover:text-[#FF3B4A] rounded shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-[#FF3B4A] bg-[#FF3B4A]/10 border border-[#FF3B4A]/30 rounded-lg">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#1E334F]">
        <p className="text-xs text-[#A8B5C7]">
          Evaluates live weather, public alerts, air quality, elevation, search grounding, and nearby safer places for your exact location.
        </p>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analysing Location Safety...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Analyze Location Safety</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
