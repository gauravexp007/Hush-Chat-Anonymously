import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Check, Copy, Link2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { copyText } from '../../lib/copy';
import type { Room } from '../../lib/types';

const cnCopy = (done: boolean) =>
  `jelly flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium ${
    done
      ? 'copy-burst border-accent/70 bg-accent/10 text-text'
      : 'border-line text-text hover:bg-surface'
  }`;

/** The invite link a QR code opens. The app reads ?join= and fills the code. */
export function inviteLink(code: string) {
  if (typeof location === 'undefined') return code;
  return `${location.origin}${location.pathname}?join=${code}`;
}

export function RoomInvite({
  room,
  onEnter,
}: {
  room: Pick<Room, 'name' | 'code' | 'kind'>;
  onEnter?: () => void;
}) {
  const [copied, setCopied] = useState<'code' | 'link' | ''>('');
  const link = useMemo(() => inviteLink(room.code ?? ''), [room.code]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(''), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy(kind: 'code' | 'link') {
    const text = kind === 'code' ? room.code ?? '' : link;
    setCopied('');
    const ok = await copyText(text);
    if (ok) setCopied(kind);
  }

  if (!room.code) {
    return (
      <div className="mt-4">
        <p className="text-[16px] text-muted">This place has no code to share.</p>
        <Button className="mt-3 w-full" onClick={onEnter}>
          Enter room
          <ArrowRight size={16} strokeWidth={2.2} />
        </Button>
      </div>
    );
  }

  return (
    <div className="anim-rise mt-4 flex flex-col gap-4">
      <div className="rounded-md border border-line bg-surface2/60 p-3">
        <p className="text-[13px] text-muted">Invite code</p>
        <p className="mt-0.5 select-all font-mono text-[30px] font-semibold leading-tight tracking-[0.18em] text-text">
          {room.code.split('').map((char, index) => (
            <span
              key={`${char}-${index}`}
              className="code-char"
              style={{ animationDelay: `${index * 45}ms` }}
            >
              {char}
            </span>
          ))}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copy('code')}
            className={cnCopy(copied === 'code')}
          >
            <span
              key={copied === 'code' ? 'on' : 'off'}
              className={copied === 'code' ? 'anim-pop flex items-center gap-1.5' : 'flex items-center gap-1.5'}
            >
              {copied === 'code' ? (
                <Check size={13} strokeWidth={2.6} className="anim-check text-accent" />
              ) : (
                <Copy size={13} strokeWidth={2.2} />
              )}
              {copied === 'code' ? 'Copied' : 'Copy code'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void copy('link')}
            className={cnCopy(copied === 'link')}
          >
            <span
              key={copied === 'link' ? 'on' : 'off'}
              className={copied === 'link' ? 'anim-pop flex items-center gap-1.5' : 'flex items-center gap-1.5'}
            >
              {copied === 'link' ? (
                <Check size={13} strokeWidth={2.6} className="anim-check text-accent" />
              ) : (
                <Link2 size={13} strokeWidth={2.2} />
              )}
              {copied === 'link' ? 'Link copied' : 'Copy link'}
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        {/* A white sheet lands, then the black cells form the code. */}
        <div className="qr-sheet">
          <div className="qr-ink">
            <QRCodeSVG
              value={link}
              size={164}
              level="M"
              marginSize={0}
              bgColor="#ffffff"
              fgColor="#0e1113"
              title={`QR code for ${room.name}`}
            />
          </div>
        </div>
        <p className="max-w-[36ch] text-center text-[13px] leading-snug text-muted">
          Anyone with this code can join. A picture from a phone camera opens the room.
        </p>
      </div>

      {onEnter ? (
        <Button className="w-full" onClick={onEnter}>
          Enter room
          <ArrowRight size={16} strokeWidth={2.2} />
        </Button>
      ) : null}
      <p className="text-center text-[13px] text-muted">
        You choose a nickname for yourself before you go in.
      </p>
    </div>
  );
}
