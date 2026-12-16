'use client';

import { useEffect, useState } from 'react';
import { Scanner, outline, setZXingModuleOverrides, useDevices, type IDetectedBarcode, type IScannerError } from '@yudiel/react-qr-scanner';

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

export default function QrCheckScanner({ onApplicantDetected }: QrCheckScannerProps) {
  const devices = useDevices();
  const [selectedDevice, setSelectedDevice] = useState<string>('');
  const [paused, setPaused] = useState(false);
  const [qrError, setQrError] = useState<IScannerError | null>(null);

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

      const rawValue = detectedCodes[0]?.rawValue;
      if (rawValue && onApplicantDetected) {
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
            onApplicantDetected({ firstName, middleName, lastName, suffix });
          }
        } catch {
          // Ignore non-JSON QR codes
        }
      }
    }
  };

  const handleError = (error: IScannerError) => {
    console.error('QR Scanner error:', error);
    setQrError(error);
  };

  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-[#2e3192]/15 bg-[#f6f7ff]/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#2e3192]">
          Scan PhilSys / ID QR Code
        </p>
        <div className="flex items-center gap-2">
          {devices.length > 0 && (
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
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="h-8 rounded-lg border border-[#2e3192]/20 bg-white px-2.5 text-xs font-semibold text-[#2e3192] hover:bg-[#f6f7ff]"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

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

      {qrError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p className="font-bold">Scanner error ({qrError.kind}):</p>
          <p className="mt-0.5">{qrError.message}</p>
        </div>
      )}
    </div>
  );
}
