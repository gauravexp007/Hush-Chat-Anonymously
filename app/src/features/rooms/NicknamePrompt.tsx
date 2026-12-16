import { useEffect, useState } from 'react';
import { Loader2, UserRound } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

const field =
  'h-11 w-full rounded-sm border border-line bg-bg/40 px-3 text-[16px] text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

/** Ask for the name a person shows inside one room, before they enter it. */
export function NicknamePrompt({
  open,
  roomName,
  username,
  initialName,
  busy,
  error,
  onSubmit,
  onClose,
}: {
  open: boolean;
  roomName: string;
  username: string;
  initialName?: string;
  busy?: boolean;
  error?: string;
  onSubmit: (nickname: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialName || username);
  const saved = initialName || username;

  useEffect(() => {
    if (open) setValue(initialName || username);
  }, [open, username, initialName]);

  const clean = value.trim();
  const ready = clean.length >= 2 && clean.length <= 24;

  return (
    <Modal
      open={open}
      onClose={onClose}
      label="Choose a nickname"
      title="Pick a nickname"
      subtitle={`People in ${roomName || 'this room'} see this name. Your username stays private.`}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          onSubmit(clean);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="nickname" className="text-[14px] font-medium text-text">
            Nickname
          </label>
          <div className="relative">
            <UserRound
              size={16}
              strokeWidth={1.8}
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="nickname"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={username}
              maxLength={24}
              autoComplete="nickname"
              className={`${field} pl-9`}
              autoFocus
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-muted">2 to 24 characters.</p>
            {clean !== saved ? (
              <button
                type="button"
                onClick={() => setValue(saved)}
                className="text-[13px] font-medium text-accent transition-opacity duration-150 hover:opacity-80"
              >
                Use my saved name
              </button>
            ) : null}
          </div>
        </div>

        {error ? (
          <p role="alert" className="text-[14px] leading-snug text-alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={!ready || busy} className="w-full">
          {busy ? <Loader2 size={16} strokeWidth={2.2} className="animate-spin" /> : null}
          Enter room
        </Button>
      </form>
    </Modal>
  );
}
