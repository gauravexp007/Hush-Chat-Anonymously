import { useState } from 'react';
import { Hash, KeyRound, Loader2, Lock, Users } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';

type Tab = 'create' | 'join';

const field =
  'h-11 w-full rounded-sm border border-line bg-bg/40 px-3 text-sm text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

export function NewRoomDialog({
  open,
  onClose,
  notify,
  onJoined,
}: {
  open: boolean;
  onClose: () => void;
  notify: (text: string) => void;
  onJoined: (roomId: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('create');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'room' | 'club'>('room');
  const [approval, setApproval] = useState(false);
  const [lifetime, setLifetime] = useState<'permanent' | 'temporary'>('permanent');
  const [topic, setTopic] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function reset() {
    setName('');
    setTopic('');
    setCode('');
    setError('');
    setBusy(false);
    setKind('room');
    setApproval(false);
    setLifetime('permanent');
    setTab('create');
  }

  function close() {
    if (busy) return;
    reset();
    onClose();
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Give the room a name first.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.createRoom({
        name: name.trim(),
        kind,
        topic: topic.trim(),
        approval: kind === 'club' ? approval : undefined,
        lifetime: kind === 'room' ? lifetime : 'permanent',
      });
      reset();
      onJoined(res.roomId);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The room did not open. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function join(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setError('Room codes are 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.joinRoom(clean);
      reset();
      onJoined(res.roomId);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      label="New room"
      title="A new door"
      subtitle="Private rooms use a code. Clubs are listed for anyone to find."
    >
      <div className="flex gap-1 rounded-sm bg-surface2 p-1" role="tablist" aria-label="New or join">
        {(['create', 'join'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => {
              setTab(item);
              setError('');
            }}
            className={cn(
              'h-9 flex-1 rounded-xs text-xs font-medium transition-colors duration-150',
              tab === item ? 'bg-surface text-text' : 'text-muted hover:text-text',
            )}
          >
            {item === 'create' ? 'Start something' : 'Join with a code'}
          </button>
        ))}
      </div>

      {tab === 'create' ? (
        <form className="mt-4 flex flex-col gap-4" onSubmit={create}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="room-name" className="text-xs font-medium text-text">
              Name
            </label>
            <input
              id="room-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="night shift"
              maxLength={60}
              className={field}
              autoFocus
            />
            <p className="text-[11px] text-muted">Anyone in the room sees this name.</p>
          </div>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-xs font-medium text-text">Kind</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['room', 'Private room', 'Only people with the code get in.', Lock],
                  ['club', 'Public club', 'Shows in the club list.', Users],
                ] as const
              ).map(([id, label, copy, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={kind === id}
                  onClick={() => setKind(id)}
                  className={cn(
                    'flex flex-col gap-1 rounded-md border p-3 text-left transition-colors duration-150',
                    kind === id
                      ? 'border-accent bg-surface2'
                      : 'border-line hover:border-muted/60',
                  )}
                >
                  <Icon size={16} strokeWidth={2} className="text-muted" aria-hidden />
                  <span className="text-xs font-medium text-text">{label}</span>
                  <span className="text-[11px] leading-snug text-muted">{copy}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {kind === 'room' ? (
            <label className="flex items-start gap-2.5 rounded-sm border border-line p-3">
              <input
                type="checkbox"
                checked={lifetime === 'temporary'}
                onChange={(event) => setLifetime(event.target.checked ? 'temporary' : 'permanent')}
                className="mt-0.5 size-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-xs font-medium text-text">Temporary room</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                  Nothing is copied to the cloud database. The room lives on this server only.
                </span>
              </span>
            </label>
          ) : null}

          {kind === 'club' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="room-topic" className="text-xs font-medium text-text">
                  Topic <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="room-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="what happens here"
                  maxLength={200}
                  className={field}
                />
              </div>
              <label className="flex items-start gap-2.5 rounded-sm border border-line p-3">
                <input
                  type="checkbox"
                  checked={approval}
                  onChange={(event) => setApproval(event.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--accent)]"
                />
                <span>
                  <span className="block text-xs font-medium text-text">Ask before joining</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                    People wait until you or a mod approve them.
                  </span>
                </span>
              </label>
            </>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs leading-snug text-alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? <Loader2 size={16} strokeWidth={2.2} className="animate-spin" /> : <Hash size={16} strokeWidth={2.2} />}
            {kind === 'room' ? 'Open the room' : 'Start the club'}
          </Button>
        </form>
      ) : (
        <form className="mt-4 flex flex-col gap-4" onSubmit={join}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="room-code" className="text-xs font-medium text-text">
              Room code
            </label>
            <div className="relative">
              <KeyRound
                size={16}
                strokeWidth={1.8}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="room-code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="K7QM2XP9"
                maxLength={12}
                autoCapitalize="characters"
                spellCheck={false}
                className={cn(field, 'pl-9 font-mono tracking-[0.18em]')}
                autoFocus
              />
            </div>
            <p className="text-[11px] text-muted">
              Ask the host for the eight characters. Case does not matter.
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-xs leading-snug text-alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? <Loader2 size={16} strokeWidth={2.2} className="animate-spin" /> : null}
            Knock
          </Button>
        </form>
      )}
    </Modal>
  );
}
