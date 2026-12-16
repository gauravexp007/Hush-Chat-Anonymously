import { useId, useMemo, useState } from 'react';
import { PanelLeftClose, Plus, Search, Settings } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { HushMark } from '../../components/Brand';
import { IconButton } from '../../components/ui/IconButton';
import { cn } from '../../lib/cn';
import type { Room } from '../../lib/types';

interface Props {
  rooms: Room[];
  activeId: string;
  username: string;
  mask: string;
  onSelect: (roomId: string) => void;
  onNew?: () => void;
  onSettings: () => void;
  onExploreClubs?: () => void;
  className?: string;
  title?: string;
  /** Shrink the list to a rail that shows only logos. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

function timeOf(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60 * 60_000) return `${Math.max(1, Math.round(diff / 60_000))}m`;
  if (diff < 24 * 60 * 60_000) return `${Math.round(diff / 60 / 60_000)}h`;
  return `${Math.round(diff / 24 / 60 / 60_000)}d`;
}

export function ChatList({
  rooms,
  activeId,
  username,
  mask,
  onSelect,
  onNew,
  onSettings,
  onExploreClubs,
  className,
  title = 'Chats',
  collapsed = false,
  onToggleCollapse,
}: Props) {
  const [query, setQuery] = useState('');
  const filterId = useId();

  const groups = useMemo(() => {
    const filtered = rooms
      .filter((room) => room.name.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => b.lastAt - a.lastAt);
    const unread = filtered.filter((room) => room.unread > 0);
    const rest = filtered.filter((room) => room.unread === 0);
    return [
      { label: 'Unread', items: unread },
      { label: 'Rooms', items: rest.filter((room) => room.kind === 'room') },
      { label: 'Clubs', items: rest.filter((room) => room.kind === 'club') },
    ];
  }, [rooms, query]);

  if (collapsed) {
    const ordered = [...rooms].sort((a, b) => b.lastAt - a.lastAt);
    return (
      <div className={cn('flex h-full w-full flex-col items-center', className)}>
        <div className="flex shrink-0 flex-col items-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Show chats"
            title="Show chats"
            className="grid size-11 place-items-center rounded-full transition-colors duration-200 hover:bg-surface2"
          >
            <HushMark className="size-8" />
          </button>
        </div>

        <div className="scroll-thin mt-2 flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto overscroll-contain px-2 py-2">
          {ordered.map((room) => {
            const active = room.id === activeId;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelect(room.id)}
                aria-label={room.name}
                title={room.name}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'relative grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,transform,box-shadow] duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:bg-surface2 active:scale-95',
                  active && 'bg-surface2 ring-2 ring-accent ring-offset-2 ring-offset-surface',
                )}
              >
                <Avatar
                  mask={room.name.replace(/\s+/g, '-')}
                  color={room.kind === 'club' ? '#FFC46B' : '#7FC8F8'}
                  size={36}
                />
                {room.unread > 0 ? (
                  <span
                    aria-hidden
                    className="absolute right-0.5 top-0.5 size-2.5 rounded-full border-2 border-surface bg-accent"
                  />
                ) : null}
              </button>
            );
          })}
          {ordered.length === 0 ? (
            <span aria-hidden className="mt-2 size-2 rounded-full bg-line" />
          ) : null}
        </div>

        <div className="shrink-0 border-t border-line/70 p-2">
          <IconButton label="Settings" onClick={onSettings} className="size-10">
            <Settings size={19} strokeWidth={1.8} />
          </IconButton>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex h-full w-full flex-col', className)}>
      <div className="shrink-0 px-4 pb-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <HushMark className="size-8" />
            <span className="display truncate text-[15px] font-semibold tracking-tight">hush</span>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {onToggleCollapse ? (
              <IconButton label="Hide chat list" onClick={onToggleCollapse} className="size-10">
                <PanelLeftClose size={19} strokeWidth={1.8} />
              </IconButton>
            ) : null}
            <IconButton label="Settings" onClick={onSettings} className="size-10">
              <Settings size={19} strokeWidth={1.8} />
            </IconButton>
            {onNew ? (
              <button
                type="button"
                onClick={onNew}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 text-xs font-semibold text-accent-ink transition-transform duration-150 active:scale-95"
              >
                <Plus size={15} strokeWidth={2.6} />
                New
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <h2 className="display text-xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onSettings}
            className="truncate text-[11px] text-muted transition-colors duration-150 hover:text-text"
          >
            as {username}
          </button>
        </div>

        <div className="mt-3 flex h-10 items-center gap-2 rounded-sm bg-surface2 px-3 focus-within:ring-1 focus-within:ring-accent/50">
          <Search size={16} strokeWidth={2} className="text-muted" aria-hidden />
          <label className="sr-only" htmlFor={filterId}>
            Filter chats
          </label>
          <input
            id={filterId}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter chats"
            className="w-full bg-transparent text-sm text-text placeholder:text-muted focus:outline-none"
          />
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {groups.map((group) =>
          group.items.length ? (
            <section key={group.label} className="mt-3">
              <div className="flex items-center justify-between gap-2 px-2 pb-1">
                <h3
                  className={cn(
                    'text-[11px] font-medium',
                    group.label === 'Unread' ? 'text-accent' : 'text-muted',
                  )}
                >
                  {group.label}
                </h3>
                {group.label === 'Clubs' && onExploreClubs ? (
                  <button
                    type="button"
                    onClick={onExploreClubs}
                    className="text-[11px] font-medium text-muted transition-colors duration-150 hover:text-text"
                  >
                    Explore
                  </button>
                ) : null}
              </div>
              {group.items.map((room, index) => {
                const active = room.id === activeId;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSelect(room.id)}
                    aria-current={active ? 'true' : undefined}
                    style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                    className={cn(
                      'anim-fade relative flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-[background-color,transform,box-shadow] duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:translate-x-0.5 active:scale-[0.995]',
                      active ? 'bg-surface2' : 'hover:bg-surface2/60',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-full bg-accent transition-[height,opacity] duration-300 ease-[cubic-bezier(.16,1,.3,1)]',
                        active ? 'h-6 opacity-100' : 'h-1 opacity-0',
                      )}
                    />
                    <Avatar
                      mask={room.name.replace(/\s+/g, '-')}
                      color={room.kind === 'club' ? '#FFC46B' : '#7FC8F8'}
                      size={36}
                      online={room.unread === 0 && room.kind === 'room'}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span
                          className={cn(
                            'truncate text-sm text-text',
                            room.unread > 0 ? 'font-semibold' : 'font-medium',
                          )}
                        >
                          {room.name}
                        </span>
                        <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted">
                          {room.lastAt ? timeOf(room.lastAt) : ''}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span
                          className={cn(
                            'truncate text-xs',
                            room.unread > 0 ? 'text-text/80' : 'text-muted',
                          )}
                        >
                          {room.lastLine || (room.code ? `code ${room.code}` : 'No messages yet')}
                        </span>
                        {room.unread > 0 ? (
                          <span className="ml-auto grid size-5 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold tabular-nums text-accent-ink">
                            {room.unread}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </section>
          ) : null,
        )}

        {groups.every((group) => group.items.length === 0) ? (
          <p className="px-3 py-10 text-center text-sm text-muted">
            {rooms.length === 0 ? 'No rooms yet.' : `No chat matches “${query}”.`}
          </p>
        ) : null}
      </div>

      <div className="hidden shrink-0 border-t border-line p-3 md:block">
        <button
          type="button"
          onClick={onSettings}
          className="w-full rounded-md border border-line bg-bg/50 p-3 text-left transition-colors duration-150 hover:bg-surface2"
        >
          <p className="text-[11px] text-muted">You are</p>
          <p className="mt-0.5 font-display text-sm font-semibold">@{username}</p>
          <p className="mt-1 truncate text-[11px] leading-snug text-muted">
            Rooms see you as {mask}
          </p>
        </button>
      </div>
    </div>
  );
}
