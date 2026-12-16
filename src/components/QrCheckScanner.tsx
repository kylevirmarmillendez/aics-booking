'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { Camera, ImageUp } from 'lucide-react';
import { Scanner, outline, setZXingModuleOverrides, useDevices, type IDetectedBarcode, type IScannerError } from '@yudiel/react-qr-scanner';
import { BarcodeDetector } from 'barcode-detector/ponyfill';

setZXingModuleOverrides({
  locateFile: (path, prefix) => {
    if (path.endsWith('.wasm')) {
      return `/${path}`;
    }
    return prefix + path;
  },
});

export interface ParsedQrSubject {
  firstName: string;
  middleName: string;
  lastName: string;
  suffix: string;
}

interface QrCheckScannerProps {
  onApplicantDetected?: (applicant: ParsedQrSubject) => void;
}

function parseApplicantFromRawValue(rawValue: string): ParsedQrSubject | null {
  try {
    const parsed = JSON.parse(rawValue) as {
      subject?: { fName?: string; mName?: string; lName?: string; Suffix?: string; suffix?: string };
      fName?: string;
      mName?: string;
      lName?: string;
      Suffix?: string;
      suffix?: string;
      firstName?: string;
      middleName?: string;
      lastName?: string;
    };
    const subject = parsed.subject ?? parsed;
    const firstName = (subject.fName ?? parsed.firstName ?? '').trim();
    const middleName = (subject.mName ?? parsed.middleName ?? '').trim();
    const lastName = (subject.lName ?? parsed.lastName ?? '').trim();
    const suffix = (subject.Suffix ?? subject.suffix ?? parsed.Suffix ?? parsed.suffix ?? '').trim();

    if (firstName || middleName || lastName || suffix) {
      return { firstName, middleName, lastName, suffix };
    }
  } catch {
    // Ignore non-JSON QR codes
  }
  return null;
}

export default function QrCheckScanner({ onApplicantDetected }: QrCheckScannerProps) {
  const devices = useDevices();
  const [selectedDevice, setSelectedDevice] = useState<string>('');
  const [paused, setPaused] = useState(false);
  const [qrError, setQrError] = useState<IScannerError | null>(null);
  const [fileScanMessage, setFileScanMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [scanningFile, setScanningFile] = useState(false);
  const isSecure = typeof window !== 'undefined' ? window.isSecureContext : true;
  const httpsUrl =
    typeof window !== 'undefined' && window.location.protocol === 'http:'
      ? `https://${window.location.hostname}:3443${window.location.pathname}${window.location.search}`
      : '';
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setZXingModuleOverrides({
      locateFile: (path, prefix) => {
        if (path.endsWith('.wasm')) {
          return `/${path}`;
        }
        return prefix + path;
      },
    });
  }, []);

  const handleScan = (detectedCodes: IDetectedBarcode[]) => {
    if (detectedCodes.length > 0) {
      setQrError(null);
      setFileScanMessage(null);

      const rawValue = detectedCodes[0]?.rawValue;
      if (rawValue && onApplicantDetected) {
        const applicant = parseApplicantFromRawValue(rawValue);
        if (applicant) {
          onApplicantDetected(applicant);
        }
      }
    }
  };

  const handleError = (error: IScannerError) => {
    console.error('QR Scanner error:', error);
    setQrError(error);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScanningFile(true);
    setFileScanMessage(null);

    try {
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      const results = await detector.detect(file);

      if (results.length > 0 && results[0]?.rawValue) {
        const applicant = parseApplicantFromRawValue(results[0].rawValue);
        if (applicant) {
          onApplicantDetected?.(applicant);
          setFileScanMessage({ type: 'success', text: 'QR code scanned and applicant name populated.' });
          setQrError(null);
        } else {
          setFileScanMessage({ type: 'error', text: 'QR code detected, but it does not contain valid PhilSys/ID name data.' });
        }
      } else {
        setFileScanMessage({ type: 'error', text: 'No QR code could be detected in the selected image. Please try a clearer photo.' });
      }
    } catch (err) {
      console.error('File QR scan error:', err);
      setFileScanMessage({ type: 'error', text: 'Could not read QR code from the selected image.' });
    } finally {
      setScanningFile(false);
      event.target.value = '';
    }
  };

  const showLiveCamera = isSecure && qrError?.kind !== 'insecure-context';

  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-[#2e3192]/15 bg-[#f6f7ff]/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#2e3192]">
          Scan PhilSys / ID QR Code
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {showLiveCamera && devices.length > 0 && (
            <select
              value={selectedDevice}
              onChange={(e) => {
                setSelectedDevice(e.target.value);
                setQrError(null);
              }}
              aria-label="Select camera"
              className="h-8 rounded-lg border border-[#2e3192]/20 bg-white px-2 text-xs text-slate-700 outline-none focus:border-[#2e3192]"
            >
              <option value="">Default camera</option>
              {devices.map((device, index) => (
                <option key={device.deviceId || index} value={device.deviceId}>
                  {device.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          )}
          {showLiveCamera && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="h-8 rounded-lg border border-[#2e3192]/20 bg-white px-2.5 text-xs font-semibold text-[#2e3192] hover:bg-[#f6f7ff]"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={scanningFile}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2e3192] px-3 text-xs font-semibold text-white hover:bg-[#23256f] disabled:opacity-60"
          >
            {isSecure ? <ImageUp size={14} /> : <Camera size={14} />}
            {scanningFile ? 'Scanning image…' : 'Upload / Take QR Photo'}
          </button>
        </div>
      </div>

      {showLiveCamera ? (
        <div className="mx-auto max-w-xs overflow-hidden rounded-xl border border-[#2e3192]/20 bg-black">
          <Scanner
            onScan={handleScan}
            onError={handleError}
            paused={paused}
            allowMultiple={true}
            scanDelay={500}
            formats={['qr_code']}
            constraints={
              selectedDevice
                ? { deviceId: selectedDevice }
                : { facingMode: 'environment' }
            }
            components={{
              finder: true,
              torch: true,
              zoom: true,
              onOff: true,
              tracker: outline,
            }}
            styles={{
              container: { width: '100%', aspectRatio: '1 / 1' },
              video: { width: '100%', height: '100%', objectFit: 'cover' },
            }}
          />
        </div>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-[#2e3192]/15 bg-white p-4 text-center text-xs text-slate-600">
          <p className="font-semibold text-[#2e3192]">
            Live camera streaming requires a secure HTTPS connection (`https://`) or `localhost`.
          </p>
          <p className="text-slate-500">
            Click <b>Upload / Take QR Photo</b> above to capture a photo with your camera or upload an image of your PhilSys QR code—or switch to the HTTPS port for live camera scanning:
          </p>
          {httpsUrl && (
            <div>
              <a
                href={httpsUrl}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-[#2e3192] px-3 text-xs font-bold text-[#2e3192] hover:bg-[#f6f7ff]"
              >
                Open HTTPS Scanner ({httpsUrl})
              </a>
            </div>
          )}
        </div>
      )}

      {qrError && qrError.kind !== 'insecure-context' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p className="font-bold">Scanner error ({qrError.kind}):</p>
          <p className="mt-0.5">{qrError.message}</p>
        </div>
      )}

      {fileScanMessage && (
        <div
          className={`rounded-xl border p-3 text-xs font-medium ${
            fileScanMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {fileScanMessage.text}
        </div>
      )}
    </div>
  );
}
