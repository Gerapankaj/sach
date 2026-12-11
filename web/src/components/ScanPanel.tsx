import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api.ts';
import { toJpegBase64 } from '../image.ts';
import { Status } from './bits.tsx';

type Msg = { text: string; error?: boolean; busy?: boolean } | null;

const cleanCode = (s: string) => s.replace(/\D/g, '');

/** Live camera barcode scanner. Needs https or localhost; falls back to a photo of the barcode. */
function CameraScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          video.current!,
          (result) => {
            if (result && !cancelled) {
              cancelled = true;
              controls.stop();
              onCode(result.getText());
            }
          },
        );
        stop = () => controls.stop();
        if (cancelled) stop();
      } catch {
        setErr('The camera is not available here. Allow camera access, or take a photo of the barcode instead.');
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [onCode]);

  return (
    <div className="scanner" role="dialog" aria-modal="true" aria-label="Scan a barcode">
      <div className="frame">
        <video ref={video} muted playsInline />
        <span className="aim" aria-hidden="true" />
      </div>
      <p>{err || 'Point the camera at the barcode. It scans by itself.'}</p>
      <button onClick={onClose}>Close</button>
    </div>
  );
}

export function ScanPanel() {
  const nav = useNavigate();
  const [msg, setMsg] = useState<Msg>(null);
  const [camera, setCamera] = useState(false);
  const [code, setCode] = useState('');

  const goBarcode = (c: string) => {
    const digits = cleanCode(c);
    if (digits.length < 8 || digits.length > 14) return setMsg({ text: 'A barcode is 8 to 14 digits.', error: true });
    nav(`/barcode/${digits}`);
  };

  const onBarcodePhoto = async (f?: File) => {
    if (!f) return;
    setMsg({ text: 'Reading the barcode…', busy: true });
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const url = URL.createObjectURL(f);
      try {
        const res = await new BrowserMultiFormatReader().decodeFromImageUrl(url);
        goBarcode(res.getText());
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      setMsg({ text: 'No barcode found in that photo. Try closer, flat and well lit, or type the number.', error: true });
    }
  };

  const onLabelPhotos = async (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, 3);
    if (!list.length) return;
    setMsg({ text: 'Reading the label… this takes a few seconds.', busy: true });
    try {
      const images = await Promise.all(list.map((f) => toJpegBase64(f)));
      const draft = await api.readLabel(images);
      nav('/add', { state: { draft } });
    } catch (e) {
      setMsg({ text: e instanceof ApiError ? e.message : 'Could not read that photo.', error: true });
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    goBarcode(code);
  };

  return (
    <section aria-label="Scan">
      <div className="acts">
        <button className="act" onClick={() => setCamera(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 5v14M7 5v14M10 5v14M14 5v14M16.5 5v14M20 5v14" /></svg>
          <strong>Scan barcode</strong>
          <small>Live camera</small>
        </button>
        <label className="act alt">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="3" /><circle cx="12" cy="13" r="3.6" /><path d="M8 6l1.6-2.4h4.8L16 6" /></svg>
          <strong>Snap the label</strong>
          <small>Back of pack, front too</small>
          <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => (onLabelPhotos(e.target.files), (e.target.value = ''))} />
        </label>
        <button className="act alt" onClick={() => nav('/add')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h10M7 13h10M7 17h6" /></svg>
          <strong>Type it in</strong>
          <small>Copy the nutrition table</small>
        </button>
      </div>
      <form className="row" onSubmit={submit}>
        <input id="barcode" inputMode="numeric" placeholder="Or type the barcode, e.g. 890…" aria-label="Barcode number" value={code} onChange={(e) => setCode(e.target.value)} />
        <button>Look up</button>
      </form>
      <p className="note">
        No camera? <label className="link">use a photo of the barcode<input type="file" accept="image/*" hidden onChange={(e) => (onBarcodePhoto(e.target.files?.[0]), (e.target.value = ''))} /></label>.
      </p>
      <Status {...(msg ?? {})} />
      {camera && (
        <CameraScanner
          onClose={() => setCamera(false)}
          onCode={(c) => {
            setCamera(false);
            goBarcode(c);
          }}
        />
      )}
    </section>
  );
}
