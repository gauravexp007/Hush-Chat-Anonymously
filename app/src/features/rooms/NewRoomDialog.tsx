import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Cloud, Hash, KeyRound, Loader2, Lock, QrCode, Timer, Users } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Room } from '../../lib/types';
import { RoomInvite } from './RoomInvite';
import { QrScanner } from './QrScanner';

type Tab = 'create' | 'join';
type Step = 'form' | 'invite' | 'nickname';

const field =
  'h-11 w-full rounded-sm border border-line bg-bg/40 px-3 text-[16px] text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

const spring = { type: 'spring', stiffness: 340, damping: 34 } as const;

export function NewRoomDialog({
  open,
  onClose,
  notify,
  onJoined,
  username,
  defaultNickname = '',
  askNickname = true,
  initialCode = '',
}: {
  open: boolean;
  onClose: () => void;
  notify: (text: string) => void;
  onJoined: (roomId: string) => void;
  username: string;
  defaultNickname?: string;
  askNickname?: boolean;
  initialCode?: string;
}) {
  const reduced = useReducedMotion();
  const savedName = defaultNickname || username;
  const [tab, setTab] = useState<Tab>('create');
  const [step, setStep] = useState<Step>('form');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'room' | 'club'>('room');
  const [approval, setApproval] = useState(false);
  const [lifetime, setLifetime] = useState<'permanent' | 'temporary'>('permanent');
  const [topic, setTopic] = useState('');
  const [code, setCode] = useState('');
  const [created, setCreated] = useState<Room | null>(null);
  const [joincode, setJoincode] = useState('');
  const [nickname, setNickname] = useState(username);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function reset() {
    setName('');
    setTopic('');
    setCode(initialCode);
    setError('');
    setBusy(false);
    setKind('room');
    setApproval(false);
    setLifetime('permanent');
    setTab(initialCode ? 'join' : 'create');
    setStep('form');
    setCreated(null);
    setJoincode('');
    setNickname(savedName);
    setScanning(false);
  }

  useEffect(() => {
    if (!open) return;
    setCode(initialCode);
    if (initialCode) setTab('join');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCode]);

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
      setCreated(res.room);
      setNickname(savedName);
      setStep('invite');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The room did not open. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function prepareJoin(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setError('Room codes are 8 characters.');
      return;
    }
    setJoincode(clean);
    setNickname(savedName);
    if (!askNickname) {
      // Use the saved nickname without a question.
      setBusy(true);
      try {
        const res = await api.joinRoom(clean, savedName);
        if (res.status === 'pending') {
          notify('Request sent. A host will look at it.');
          reset();
          onClose();
        } else {
          reset();
          onJoined(res.roomId);
        }
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : 'That code did not work.');
      } finally {
        setBusy(false);
      }
      return;
    }
    setError('');
    setStep('nickname');
  }

  async function enterWithNickname(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    const clean = nickname.trim();
    if (clean.length < 2) {
      setError('Use at least 2 characters.');
      return;
    }
    setBusy(true);
    try {
      if (created) {
        await api.setNickname(created.id, clean);
        const id = created.id;
        reset();
        onJoined(id);
      } else {
        const res = await api.joinRoom(joincode, clean);
        if (res.status === 'pending') {
          notify('Request sent. A host will look at it.');
          reset();
          onClose();
        } else {
          reset();
          onJoined(res.roomId);
        }
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  }

  const title = step === 'invite' ? 'Share the door' : step === 'nickname' ? 'Your name here' : 'A new door';
  const subtitle =
    step === 'invite'
      ? 'Send the code or the picture. Anyone with it can ask to join.'
      : step === 'nickname'
        ? `People in ${created?.name || 'this room'} see this name. Your username stays private.`
        : 'Private rooms use a code. Clubs are listed for anyone to find.';

  return (
    <>
      <Modal open={open} onClose={close} label="New room" title={title} subtitle={subtitle}>
        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step === 'form' ? `form-${tab}` : step}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={reduced ? { duration: 0.12 } : spring}
            >
              {step === 'invite' && created ? (
                <RoomInvite
                  room={created}
                  onEnter={() => {
                    if (!askNickname) {
                      const id = created.id;
                      void api
                        .setNickname(id, savedName)
                        .then(() => {
                          reset();
                          onJoined(id);
                        })
                        .catch(() => {
                          setNickname(savedName);
                          setError('');
                          setStep('nickname');
                        });
                      return;
                    }
                    setNickname(savedName);
                    setError('');
                    setStep('nickname');
                  }}
                />
              ) : null}

              {step === 'nickname' ? (
                <form className="mt-4 flex flex-col gap-3" onSubmit={enterWithNickname}>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="join-nickname" className="text-[14px] font-medium text-text">
                      Nickname
                    </label>
                    <input
                      id="join-nickname"
                      value={nickname}
                      onChange={(event) => setNickname(event.target.value)}
                      placeholder={username}
                      maxLength={24}
                      autoComplete="nickname"
                      className={field}
                      autoFocus
                    />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] text-muted">2 to 24 characters.</p>
                      {nickname.trim() !== savedName ? (
                        <button
                          type="button"
                          onClick={() => setNickname(savedName)}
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

                  <Button type="submit" disabled={busy || nickname.trim().length < 2} className="w-full">
                    {busy ? <Loader2 size={16} strokeWidth={2.2} className="animate-spin" /> : null}
                    Enter room
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setError('');
                      setStep(created ? 'invite' : 'form');
                    }}
                  >
                    <ArrowLeft size={15} strokeWidth={2.2} />
                    Back
                  </Button>
                </form>
              ) : null}

              {step === 'form' ? (
                <>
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
                          'relative h-9 flex-1 rounded-xs text-[14px] font-medium transition-colors duration-200',
                          tab === item ? 'text-text' : 'text-muted hover:text-text',
                        )}
                      >
                        {tab === item ? (
                          <motion.span
                            layoutId="room-tab"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-xs bg-surface"
                          />
                        ) : null}
                        <span className="relative">
                          {item === 'create' ? 'Start something' : 'Join with a code'}
                        </span>
                      </button>
                    ))}
                  </div>

                  {tab === 'create' ? (
                    <form className="mt-4 flex flex-col gap-4" onSubmit={create}>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="room-name" className="text-[14px] font-medium text-text">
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
                        <p className="text-[13px] text-muted">Anyone in the room sees this name.</p>
                      </div>

                      <fieldset className="flex flex-col gap-1.5">
                        <legend className="mb-1.5 text-[14px] font-medium text-text">Kind</legend>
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
                                'jelly flex flex-col gap-1 rounded-md border p-3 text-left',
                                kind === id
                                  ? 'border-accent bg-surface2'
                                  : 'border-line hover:border-muted/60',
                              )}
                            >
                              <Icon size={16} strokeWidth={2} className="text-muted" aria-hidden />
                              <span className="text-[14px] font-medium text-text">{label}</span>
                              <span className="text-[13px] leading-snug text-muted">{copy}</span>
                            </button>
                          ))}
                        </div>
                      </fieldset>

                      {kind === 'room' ? (
                        <fieldset className="flex flex-col gap-1.5">
                          <legend className="mb-1.5 text-[14px] font-medium text-text">
                            How long it stays
                          </legend>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                ['permanent', 'Permanent', 'Kept in the cloud database.', Cloud],
                                [
                                  'temporary',
                                  'Temporary',
                                  'Lives on this server only. Not copied to the cloud database.',
                                  Timer,
                                ],
                              ] as const
                            ).map(([id, label, copy, Icon]) => (
                              <button
                                key={id}
                                type="button"
                                aria-pressed={lifetime === id}
                                onClick={() => setLifetime(id)}
                                className={cn(
                                  'jelly flex flex-col gap-1 rounded-md border p-3 text-left',
                                  lifetime === id
                                    ? 'border-accent bg-surface2'
                                    : 'border-line hover:border-muted/60',
                                )}
                              >
                                <Icon size={16} strokeWidth={2} className="text-muted" aria-hidden />
                                <span className="text-[14px] font-medium text-text">{label}</span>
                                <span className="text-[13px] leading-snug text-muted">{copy}</span>
                              </button>
                            ))}
                          </div>
                        </fieldset>
                      ) : null}

                      {kind === 'club' ? (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="room-topic" className="text-[14px] font-medium text-text">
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
                              <span className="block text-[14px] font-medium text-text">
                                Ask before joining
                              </span>
                              <span className="mt-0.5 block text-[13px] leading-snug text-muted">
                                People wait until you or a mod approve them.
                              </span>
                            </span>
                          </label>
                        </>
                      ) : null}

                      {error ? (
                        <p role="alert" className="text-[14px] leading-snug text-alert">
                          {error}
                        </p>
                      ) : null}

                      <Button
                        type="submit"
                        disabled={busy}
                        className={cn('w-full', busy && 'btn-generating')}
                      >
                        {busy ? (
                          <Loader2 size={16} strokeWidth={2.2} className="animate-spin" />
                        ) : (
                          <Hash size={16} strokeWidth={2.2} />
                        )}
                        {busy
                          ? kind === 'room'
                            ? 'Making the room…'
                            : 'Starting the club…'
                          : kind === 'room'
                            ? 'Open the room'
                            : 'Start the club'}
                      </Button>
                    </form>
                  ) : (
                    <form className="mt-4 flex flex-col gap-4" onSubmit={prepareJoin}>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="room-code" className="text-[14px] font-medium text-text">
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
                        <p className="text-[13px] text-muted">
                          Ask the host for the eight characters. Case does not matter.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setScanning(true)}
                        className="press flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-line py-3 text-[14px] font-medium text-muted transition-colors duration-200 hover:border-muted/60 hover:text-text"
                      >
                        <QrCode size={16} strokeWidth={2} />
                        Scan a QR code
                      </button>

                      {error ? (
                        <p role="alert" className="text-[14px] leading-snug text-alert">
                          {error}
                        </p>
                      ) : null}

                      <Button
                        type="submit"
                        disabled={busy}
                        className={cn('w-full', busy && 'btn-generating')}
                      >
                        {busy ? (
                          <Loader2 size={16} strokeWidth={2.2} className="animate-spin" />
                        ) : null}
                        {busy ? 'Knocking…' : 'Knock'}
                      </Button>
                    </form>
                  )}
                </>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </Modal>

      <QrScanner
        open={scanning}
        onClose={() => setScanning(false)}
        onCode={(found) => {
          setScanning(false);
          setCode(found);
          setJoincode(found);
          setTab('join');
          setNickname(savedName);
          setError('');
          setStep('nickname');
        }}
      />
    </>
  );
}
