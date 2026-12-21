import { useId, useMemo, useState } from 'react';
import {
  Hash,
  MessageCircle,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { HushMark } from '../../components/Brand';
import { IconButton } from '../../components/ui/IconButton';
import { usePrefs } from '../../lib/prefs';
import { cn } from '../../lib/cn';
import type { Room } from '../../lib/types';

type Tab = 'chats' | 'groups' | 'channels';

const TABS: Array<{ id: Tab; label: string; icon: typeof MessageCircle }> = [
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'groups', label: 'Groups', icon: Users },
  { id: 'channels', label: 'Channels', icon: Hash },
];

interface Props {
  rooms: Room[];
  activeId: string;
  onSelect: (roomId: string) => void;
  onNew?: () => void;
  onSettings: () => void;
  /** Called when a rail section (Chats, Groups, Channels) is tapped. */
  onSectionChange?: () => void;
  onExploreClubs?: () => void;
  /** Clears every unread badge in one tap. */
  onMarkAllRead?: () => void;
  className?: string;
  title?: string;
  /** Shrink the list to a rail that shows only the logos. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  /** Called when a logo is picked while the sidebar is shrunk. */
  onExpand?: () => void;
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
  onSelect,
  onNew,
  onSettings,
  onSectionChange,
  onExploreClubs,
  onMarkAllRead,
  className,
  title = 'Chats',
  collapsed = false,
  onToggleCollapse,
  onExpand,
}: Props) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('chats');
  const [prefs] = usePrefs();
  const filterId = useId();
  // Counters that replay the bounce animation when a logo is tapped.
  const [pulse, setPulse] = useState(0);
  const [markPulse, setMarkPulse] = useState(0);
  const [newPulse, setNewPulse] = useState(0);
  const [settingsPulse, setSettingsPulse] = useState(0);

  function pickTab(next: Tab) {
    setTab(next);
    setPulse((count) => count + 1);
    onSectionChange?.();
    if (collapsed) onExpand?.();
  }

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rooms
      .filter((room) => room.name.toLowerCase().includes(q))
      .filter((room) =>
        tab === 'groups' ? room.kind === 'room' : tab === 'channels' ? room.kind === 'club' : true,
      )
      .sort((a, b) => b.lastAt - a.lastAt);
    if (tab === 'groups') return [{ label: 'Groups', items: filtered }];
    if (tab === 'channels') return [{ label: 'Channels', items: filtered }];
    const unread = filtered.filter((room) => room.unread > 0);
    const rest = filtered.filter((room) => room.unread === 0);
    return [
      { label: 'Unread', items: unread },
      { label: 'Rooms', items: rest.filter((room) => room.kind === 'room') },
      { label: 'Clubs', items: rest.filter((room) => room.kind === 'club') },
    ];
  }, [rooms, query, tab]);

  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];
  const TabIcon = activeTab.icon;

  return (
    <div className={cn('flex h-full w-full', className)}>
      {/* Left logo rail: chats, groups, channels, new, and settings at the bottom. */}
      <nav
        aria-label="Chat sections"
        className={cn(
          'my-2.5 ml-2.5 mr-2.5 flex w-[64px] shrink-0 flex-col items-center gap-2 rounded-full border bg-bg/50 py-3 transition-[border-color,background-color] duration-[460ms] ease-[cubic-bezier(.34,1.32,.64,1)]',
          collapsed ? 'border-line/40' : 'border-line/60',
        )}
      >
        <button
          type="button"
          onClick={() => {
            onToggleCollapse?.();
            setMarkPulse((count) => count + 1);
          }}
          aria-label={collapsed ? 'Show chats' : 'Hide chat list'}
          title={collapsed ? 'Show chats' : 'Hide chat list'}
          className={cn(
            'jelly grid size-12 shrink-0 place-items-center rounded-full border border-transparent',
            onToggleCollapse
              ? 'hover:border-line/70 hover:bg-surface2/70'
              : 'cursor-default',
          )}
        >
          <span
            key={markPulse}
            className={cn('grid place-items-center', markPulse > 0 && 'anim-bounce')}
          >
            <HushMark className="size-9" />
          </span>
        </button>

        <div className="mt-1 flex flex-col items-center gap-1.5">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pickTab(item.id)}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'jelly grid size-11 place-items-center rounded-full border',
                  active
                    ? 'border-accent/70 bg-accent/20 text-accent shadow-[0_8px_20px_-12px_rgb(var(--accent-glow)/0.85)]'
                    : 'border-line/60 bg-surface2/40 text-muted hover:border-accent/40 hover:bg-surface2 hover:text-text',
                )}
              >
                <span
                  key={active ? pulse : 'idle'}
                  className={cn('grid place-items-center', active && pulse > 0 && 'anim-bounce')}
                >
                  <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
                </span>
              </button>
            );
          })}

          {onNew ? (
            <button
              type="button"
              onClick={() => {
                onNew();
                setNewPulse((count) => count + 1);
              }}
              aria-label="New room or club"
              title="New room or club"
              className="jelly grid size-11 place-items-center rounded-full border border-transparent bg-accent text-accent-ink"
            >
              <span
                key={newPulse}
                className={cn('grid place-items-center', newPulse > 0 && 'anim-bounce')}
              >
                <Plus size={20} strokeWidth={2.6} />
              </span>
            </button>
          ) : null}
        </div>

        <div className="flex-1" />

        <IconButton
          label="Settings"
          onClick={() => {
            onSettings();
            setSettingsPulse((count) => count + 1);
          }}
          className="size-11 shrink-0 ease-[cubic-bezier(.34,1.32,.64,1)]"
        >
          <span
            key={settingsPulse}
            className={cn('grid place-items-center', settingsPulse > 0 && 'anim-bounce')}
          >
            <Settings size={20} strokeWidth={1.8} />
          </span>
        </IconButton>
      </nav>

      <div
        aria-hidden={collapsed || undefined}
        className={cn(
          'flex min-w-0 flex-1 flex-col overflow-hidden transition-[opacity,transform] duration-[460ms] ease-[cubic-bezier(.34,1.32,.64,1)] md:w-[276px] md:flex-none md:shrink-0',
          collapsed
            ? 'pointer-events-none -translate-x-5 scale-[0.96] opacity-0'
            : 'translate-x-0 scale-100 opacity-100',
        )}
      >
          <div className="shrink-0 px-4 pb-2 pt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {/* The brand name, in the same lettering as the landing page. */}
                <span className="luxe-word truncate rounded-full border border-line/70 bg-surface2/50 px-3 pb-1.5 pt-0.5 text-[22px] leading-none">
                  hush
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                {onToggleCollapse ? (
                  <IconButton label="Hide chat list" onClick={onToggleCollapse} className="size-10">
                    <PanelLeftClose size={19} strokeWidth={1.8} />
                  </IconButton>
                ) : null}
              </div>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <TabIcon size={16} strokeWidth={2} className="text-muted" aria-hidden />
              <h2
                key={tab}
                className="display anim-bounce-soft truncate rounded-full border border-line/70 bg-surface2/50 px-3 py-1 text-lg font-semibold leading-tight"
              >
                {tab === 'chats' ? title : activeTab.label}
              </h2>
            </div>

            <div className="mt-3 flex h-10 items-center gap-2 rounded-full border border-line/60 bg-surface2/70 px-3.5 focus-within:border-accent/60 focus-within:ring-1 focus-within:ring-accent/40">
              <Search size={16} strokeWidth={2} className="text-muted" aria-hidden />
              <label className="sr-only" htmlFor={filterId}>
                Filter chats
              </label>
              <input
                id={filterId}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter chats"
                className="w-full bg-transparent text-[16px] text-text placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          <div
            key={tab}
            className="scroll-thin anim-bounce-soft min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
          >
            {groups.map((group) =>
              group.items.length ? (
                <section key={group.label} className="mt-3">
                  <div className="flex items-center justify-between gap-2 px-2 pb-1">
                    <h3
                      className={cn(
                        'text-[13px] font-medium',
                        group.label === 'Unread' ? 'text-accent' : 'text-muted',
                      )}
                    >
                      {group.label}
                    </h3>
                    {group.label === 'Clubs' && onExploreClubs ? (
                      <button
                        type="button"
                        onClick={onExploreClubs}
                        className="jelly rounded-full px-1.5 text-[13px] font-medium text-muted hover:text-text"
                      >
                        Explore
                      </button>
                    ) : null}
                    {group.label === 'Unread' && onMarkAllRead ? (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="jelly rounded-full px-1.5 text-[13px] font-medium text-muted hover:text-text"
                      >
                        Mark all read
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
                          'anim-fade jelly relative flex w-full items-center gap-2.5 rounded-[22px] border px-2 py-1.5 text-left',
                          active
                            ? 'border-accent/55 bg-surface2 shadow-[0_10px_24px_-18px_rgb(var(--accent-glow)/0.75)]'
                            : 'border-line/55 bg-surface/60 hover:border-accent/35 hover:bg-surface2/70',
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
                          color={room.kind === 'club' ? 'var(--tone-2)' : 'var(--tone-1)'}
                          size={34}
                          online={room.unread === 0 && room.kind === 'room'}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-2">
                            <span
                              className={cn(
                                'truncate text-[16px] text-text',
                                room.unread > 0 ? 'font-semibold' : 'font-medium',
                              )}
                            >
                              {room.name}
                            </span>
                            <span className="ml-auto shrink-0 text-[13px] tabular-nums text-muted">
                              {room.lastAt ? timeOf(room.lastAt) : ''}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-2">
                            <span
                              className={cn(
                                'truncate text-[14px]',
                                room.unread > 0 ? 'text-text/80' : 'text-muted',
                              )}
                            >
                              {prefs.previews
                                ? room.lastLine || (room.code ? `code ${room.code}` : 'No messages yet')
                                : room.unread > 0
                                  ? 'New message'
                                  : 'Preview off'}
                            </span>
                            {room.unread > 0 ? (
                              <span className="ml-auto grid size-5 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold tabular-nums text-accent-ink">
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
              <p className="px-3 py-10 text-center text-[16px] text-muted">
                {rooms.length === 0
                  ? 'No rooms yet.'
                  : query
                    ? `No chat matches “${query}”.`
                    : `No ${tab === 'groups' ? 'groups' : tab === 'channels' ? 'channels' : 'chats'} yet.`}
              </p>
            ) : null}
          </div>
      </div>
    </div>
  );
}
