import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Loader2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

/** Pull the room code out of a hush invite link, or accept a bare code. */
export function codeFrom(text: string): string | null {
  const raw = text.trim();
  const fromLink = raw.match(/[?&](?:join|room)=([A-Za-z0-9]+)/);
  const candidate = (fromLink ? fromLink[1] : raw).toUpperCase();
  return /^[A-Z0-9]{4,12}$/.test(candidate) ? candidate : null;
}

export function QrScanner({
  open,
  onClose,
  onCode,
}: {
  open: boolean;
  onClose: () => void;
  onCode: (code: string) => void;
}) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(true);
  const close = useCallback(() => {
    setError('');
    setStarting(true);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!navigator.mediaDevices?.getUserMedia) {
      setStarting(false);
      setError('This browser cannot open the camera. Type the code instead.');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((opened) => {
        if (stopped) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        const element = video.current;
        if (!element) return;
        element.srcObject = opened;
        return element.play().then(() => setStarting(false));
      })
      .catch(() => {
        if (stopped) return;
        setStarting(false);
        setError('The camera did not start. Allow camera access, or type the code.');
      });

    function scan() {
      if (stopped) return;
      const element = video.current;
      if (element && element.readyState >= 2 && context) {
        const width = Math.min(element.videoWidth, 640);
        const scale = width / (element.videoWidth || 1);
        canvas.width = width;
        canvas.height = Math.round((element.videoHeight || 1) * scale);
        context.drawImage(element, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(pixels.data, pixels.width, pixels.height, {
          inversionAttempts: 'dontInvert',
        });
        const code = found ? codeFrom(found.data) : null;
        if (code) {
          stopped = true;
          onCode(code);
          return;
        }
      }
      timer = window.setTimeout(scan, 240);
    }
    timer = window.setTimeout(scan, 320);

    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open, onCode]);

  return (
    <Modal
      open={open}
      onClose={close}
      label="Scan a room code"
      title="Point at the code"
      subtitle="Hold the other screen inside the frame."
    >
      <div className="relative overflow-hidden rounded-md border border-line bg-[#0e1113]">
        <video
          ref={video}
          playsInline
          muted
          aria-label="Camera view"
          className="aspect-square w-full object-cover"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-10 rounded-md border-2 border-accent/70"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-10 top-10 h-0.5 animate-pulse bg-accent/80"
        />
        {starting && !error ? (
          <div className="absolute inset-0 grid place-items-center bg-[#0e1113]/60">
            <span className="flex items-center gap-2 text-[14px] text-white/80">
              <Loader2 size={15} className="animate-spin" />
              Opening the camera
            </span>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-[14px] leading-snug text-alert">
          {error}
        </p>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
          <Camera size={13} strokeWidth={2} aria-hidden />
          The code is read on this device. Nothing is uploaded.
        </p>
      )}

      <Button type="button" variant="quiet" onClick={close} className="mt-3 w-full">
        Type the code instead
      </Button>
    </Modal>
  );
}
