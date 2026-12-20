import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Copy, Ellipsis, LogOut, Pencil, QrCode, Search, Users, X } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { IconButton } from '../../components/ui/IconButton';
import { Modal } from '../../components/ui/Modal';
import { RoomInvite } from '../rooms/RoomInvite';
import { copyText } from '../../lib/copy';
import type { Person, Room } from '../../lib/types';

interface Props {
  room: Room | null;
  members: Person[];
  onlineCount: number;
  onOpenList: () => void;
  onSearch: (query: string) => void;
  searchQuery: string;
  matchCount: number;
  onLeave: () => void;
  onOpenPeople: () => void;
  /** Opens the drawing pad. Phones reach it from this menu. */
  onDraw?: () => void;
  notify: (text: string) => void;
}

export function ChatHeader({
  room,
  members,
  onlineCount,
  onOpenList,
  onSearch,
  searchQuery,
  matchCount,
  onLeave,
  onOpenPeople,
  onDraw,
  notify,
}: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const debounce = useRef<number | null>(null);

  useEffect(() => {
    if (searchOpen) input.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => onSearch(query), 320);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, [query, onSearch]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuOpen]);

  /** Closing the field also clears the filter, so the room comes back. */
  function closeSearch() {
    setSearchOpen(false);
    setQuery('');
    onSearch('');
  }

  async function copyCode() {
    if (!room?.code) {
      notify('Clubs are public. Share the name instead.');
      return;
    }
    const ok = await copyText(room.code);
    if (ok) {
      setCopied(true);
      notify('Room code copied.');
    } else {
      notify(`Your code is ${room.code}. Copy it by hand.`);
    }
  }

  const here = members.filter((person) => person.online).slice(0, 3);

  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-bg via-bg/80 to-transparent"
      />
      <div className="relative flex items-center gap-2 px-2 py-2 sm:px-3">
        <IconButton
          label="Back to chats"
          onClick={onOpenList}
          className="border-line/60 bg-surface/85 backdrop-blur-md md:hidden"
        >
          <ArrowLeft size={20} strokeWidth={1.9} />
        </IconButton>

        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line/60 bg-surface/85 py-1 pl-1 pr-3 shadow-[0_10px_24px_-20px_rgb(var(--shadow-ink)/0.8)] backdrop-blur-md md:w-fit md:max-w-[420px] md:flex-none">
          <span
            aria-hidden
            className="room-head-avatar grid size-8 shrink-0 place-items-center rounded-full bg-accent font-display text-lg font-extrabold lowercase text-accent-ink"
          >
            {room?.kind === 'club' ? '#' : (room?.name[0] ?? '·')}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="display room-title text-[17px] font-semibold leading-tight">
              {room?.name ?? 'Loading room'}
            </h1>
          <div className="room-meta flex items-center gap-1.5 text-[13px] leading-tight text-muted">
            {room?.code ? (
              <button
                type="button"
                onClick={copyCode}
                className={`group/code jelly -mx-1 flex shrink-0 items-center gap-1 rounded-xs px-1 py-0.5 font-mono tracking-wider text-muted hover:bg-surface2 hover:text-text ${copied ? 'copy-burst text-text' : ''}`}
                aria-label={`Copy room code ${room.code}`}
              >
                {room.code}
                {copied ? (
                  <span key="copied" className="anim-pop inline-flex">
                    <Check size={11} strokeWidth={3} className="anim-check text-accent" />
                  </span>
                ) : (
                  <Copy
                    size={11}
                    strokeWidth={2}
                    className="opacity-0 transition-opacity duration-150 group-hover/code:opacity-100"
                  />
                )}
              </button>
            ) : (
              <span className="shrink-0">{room?.kind === 'club' ? 'public club' : 'private room'}</span>
            )}
            <span aria-hidden className="hidden shrink-0 sm:inline">
              ·
            </span>
            <span className="hidden shrink-0 sm:inline">{onlineCount} here</span>
            {room?.role !== 'member' ? (
              <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
                <span aria-hidden>·</span>
                <span className="capitalize">{room?.role}</span>
              </span>
            ) : null}
          </div>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-line/60 bg-surface/85 p-1 shadow-[0_10px_24px_-20px_rgb(var(--shadow-ink)/0.8)] backdrop-blur-md">
          {here.length > 0 ? (
            <div className="hidden items-center pl-1.5 pr-0.5 lg:flex" aria-hidden>
              <div className="flex -space-x-1.5">
                {here.map((person) => (
                  <Avatar
                    key={person.id}
                    mask={person.mask}
                    color={person.color}
                    size={26}
                    className="ring-2 ring-surface"
                  />
                ))}
              </div>
              {members.length > here.length ? (
                <span className="ml-1.5 text-[13px] tabular-nums text-muted">
                  +{members.length - here.length}
                </span>
              ) : null}
            </div>
          ) : null}

          <IconButton
            label="People in this room"
            variant="ghost"
            onClick={onOpenPeople}
            className="size-9"
          >
            <Users size={19} strokeWidth={1.8} />
          </IconButton>
          <span className="hidden sm:inline-flex">
            <IconButton
              label="Search this chat"
              variant="ghost"
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            >
              {searchOpen ? (
                <X size={19} strokeWidth={1.9} />
              ) : (
                <Search size={19} strokeWidth={1.9} />
              )}
            </IconButton>
          </span>

          <div className="relative">
            <IconButton
              label="Room menu"
              variant="ghost"
              className="size-9"
              aria-expanded={menuOpen}
              onClick={(event) => {
                event.stopPropagation();
                setMenuOpen((v) => !v);
              }}
            >
              <Ellipsis size={19} strokeWidth={1.9} />
            </IconButton>
          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="elev-3 absolute right-0 top-full z-30 mt-1 w-52 rounded-md border border-line bg-surface p-1"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSearchOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2 sm:hidden"
                >
                  <Search size={15} strokeWidth={1.9} className="text-muted" />
                  Find in this chat
                </button>
                {onDraw ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDraw();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2 sm:hidden"
                  >
                    <Pencil size={15} strokeWidth={1.9} className="text-muted" />
                    Draw a picture
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    void copyCode();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                >
                  <Copy size={15} strokeWidth={1.9} className="text-muted" />
                  Copy invite code
                </button>
                {room?.code ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setInviteOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                  >
                    <QrCode size={15} strokeWidth={1.9} className="text-muted" />
                    Show invite QR
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLeave();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-alert transition-colors duration-150 hover:bg-surface2"
                >
                  <LogOut size={15} strokeWidth={1.9} />
                  Leave this room
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
          </div>
        </div>
      </div>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        label="Invite people"
        title={room?.name ?? 'Invite people'}
        subtitle="Send the code or the picture. Anyone with it can ask to join."
      >
        {room ? <RoomInvite room={room} /> : null}
      </Modal>

      <AnimatePresence initial={false}>
        {searchOpen ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden"
          >
            <div className="mx-3 mb-2 flex items-center gap-2 rounded-full border border-line/60 bg-surface/90 px-3.5 shadow-[0_10px_24px_-20px_rgb(var(--shadow-ink)/0.8)] backdrop-blur-md">
              <Search size={16} strokeWidth={2} className="text-muted" aria-hidden />
              <input
                ref={input}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find in this chat"
                aria-label="Find in this chat"
                className="h-9 w-full bg-transparent text-[16px] text-text placeholder:text-muted focus:outline-none"
              />
              {searchQuery ? (
                <p className="shrink-0 text-[14px] text-muted" aria-live="polite">
                  {matchCount} {matchCount === 1 ? 'match' : 'matches'}
                </p>
              ) : null}
              <IconButton
                label="Close search"
                variant="ghost"
                onClick={closeSearch}
                className="size-8 shrink-0"
              >
                <X size={16} strokeWidth={2} />
              </IconButton>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
