import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Person } from '../../lib/types';

type Club = {
  id: string;
  name: string;
  topic: string;
  memberCount: number;
  openJoin: boolean;
  joined: boolean;
  pending: boolean;
  role: string | null;
  people: Person[];
};

type Request = { id: string; mask: string; color: string; at: number };

const field =
  'h-11 w-full rounded-sm border border-line bg-bg/40 px-3 text-[16px] text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

export function ClubExplorer({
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
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [requests, setRequests] = useState<Record<string, Request[] | undefined>>({});
  const [showRequests, setShowRequests] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [approval, setApproval] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [error, setError] = useState('');
  const debounce = useRef<number | null>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const { clubs: list } = await api.clubs(q);
      setClubs(list);
    } catch {
      notify('The club list did not load.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!open) return;
    void load('');
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => void load(query), 300);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, [query, open, load]);

  async function join(club: Club) {
    setBusyId(club.id);
    try {
      const { status } = await api.joinClub(club.id);
      if (status === 'active') {
        onJoined(club.id);
        notify(`You joined ${club.name}.`);
      } else {
        setClubs((current) =>
          current.map((item) => (item.id === club.id ? { ...item, pending: true } : item)),
        );
        notify('Request sent. A host will look at it.');
      }
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'That did not work. Try again.');
    } finally {
      setBusyId('');
    }
  }

  async function openRequests(club: Club) {
    if (showRequests === club.id) {
      setShowRequests('');
      return;
    }
    setShowRequests(club.id);
    if (requests[club.id]) return;
    try {
      const { requests: list } = await api.clubRequests(club.id);
      setRequests((current) => ({ ...current, [club.id]: list }));
    } catch {
      notify('Could not load requests.');
    }
  }

  async function decide(club: Club, request: Request, action: 'approve' | 'deny') {
    try {
      await api.decide(club.id, request.id, action);
      setRequests((current) => ({
        ...current,
        [club.id]: (current[club.id] ?? []).filter((item) => item.id !== request.id),
      }));
      if (action === 'approve') {
        setClubs((current) =>
          current.map((item) =>
            item.id === club.id ? { ...item, memberCount: item.memberCount + 1 } : item,
          ),
        );
        notify(`${request.mask} is in.`);
      } else {
        notify('Request denied.');
      }
    } catch {
      notify('That did not work.');
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Give the club a name.');
      return;
    }
    setCreateBusy(true);
    try {
      const res = await api.createRoom({
        name: name.trim(),
        kind: 'club',
        topic: topic.trim(),
        approval,
      });
      onJoined(res.roomId);
      notify('Club started.');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The club did not open.');
    } finally {
      setCreateBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      label="Clubs"
      title="Clubs"
      subtitle="Public rooms. Join one, or start one of your own."
      className="sm:max-w-[540px]"
    >
      <div className="flex h-10 items-center gap-2 rounded-sm bg-surface2 px-3">
        <Search size={16} strokeWidth={2} className="text-muted" aria-hidden />
        <label className="sr-only" htmlFor="club-search">
          Search clubs
        </label>
        <input
          id="club-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search clubs"
          className="w-full bg-transparent text-[16px] text-text placeholder:text-muted focus:outline-none"
        />
        {loading ? <Loader2 size={15} className="animate-spin text-muted" aria-hidden /> : null}
      </div>

      <ul className="mt-2 divide-y divide-line/70">
        {clubs.map((club, index) => {
          const canModerate = club.role === 'creator' || club.role === 'moderator';
          const shownRequests = requests[club.id];
          return (
            <li
              key={club.id}
              className="anim-fade py-3"
              style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
            >
              <div className="flex items-start gap-3">
                <Avatar
                  mask={club.name.replace(/\s+/g, '-')}
                  color="var(--tone-2)"
                  size={38}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-medium text-text">{club.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">
                    {club.topic || 'No topic yet.'}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="flex items-center gap-1 text-[13px] text-muted">
                      <Users size={12} strokeWidth={2} aria-hidden />
                      {club.memberCount} inside
                    </span>
                    {club.people.length ? (
                      <span className="flex -space-x-1.5" aria-hidden>
                        {club.people.slice(0, 3).map((person) => (
                          <Avatar
                            key={person.id}
                            mask={person.mask}
                            color={person.color}
                            size={18}
                            className="ring-2 ring-surface"
                          />
                        ))}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="shrink-0">
                  {club.joined ? (
                    <button
                      type="button"
                      onClick={() => onJoined(club.id)}
                      className="flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[14px] font-medium text-text transition-colors duration-150 hover:bg-surface2"
                    >
                      Open
                      <ArrowRight size={13} strokeWidth={2.2} />
                    </button>
                  ) : club.pending ? (
                    <span className="flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[14px] text-muted">
                      <Check size={13} strokeWidth={2.2} />
                      Asked
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void join(club)}
                      disabled={busyId === club.id}
                      className="flex h-9 items-center gap-1.5 rounded-full bg-accent px-3 text-[14px] font-semibold text-accent-ink transition-transform duration-150 active:scale-[0.98] disabled:opacity-50"
                    >
                      {busyId === club.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : null}
                      {club.openJoin ? 'Join' : 'Ask'}
                    </button>
                  )}
                </div>
              </div>

              {canModerate ? (
                <div className="mt-2 pl-[50px]">
                  <button
                    type="button"
                    onClick={() => void openRequests(club)}
                    className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-150 hover:text-text"
                  >
                    <UserCheck size={12} strokeWidth={2} />
                    {showRequests === club.id ? 'Hide requests' : 'Join requests'}
                  </button>
                  {showRequests === club.id ? (
                    shownRequests === undefined ? (
                      <p className="mt-2 text-[13px] text-muted">Loading…</p>
                    ) : shownRequests.length === 0 ? (
                      <p className="mt-2 text-[13px] text-muted">Nobody is waiting.</p>
                    ) : (
                      <ul className="mt-2 flex flex-col gap-1.5">
                        {shownRequests.map((request) => (
                          <li
                            key={request.id}
                            className="flex items-center gap-2 rounded-sm border border-line px-2 py-1.5"
                          >
                            <Avatar mask={request.mask} color={request.color} size={22} />
                            <span className="min-w-0 flex-1 truncate text-[13px] text-text">
                              {request.mask}
                            </span>
                            <button
                              type="button"
                              onClick={() => void decide(club, request, 'approve')}
                              aria-label={`Approve ${request.mask}`}
                              className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink transition-transform duration-150 active:scale-[0.96]"
                            >
                              <Check size={13} strokeWidth={3} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void decide(club, request, 'deny')}
                              aria-label={`Deny ${request.mask}`}
                              className="grid size-7 place-items-center rounded-full border border-line text-muted transition-colors duration-150 hover:text-text"
                            >
                              <X size={13} strokeWidth={2.4} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}

        {!loading && clubs.length === 0 ? (
          <li className="py-10 text-center text-[16px] text-muted">
            {query ? `No club matches “${query}”.` : 'No clubs yet. Start the first one.'}
          </li>
        ) : null}
      </ul>

      <div className="mt-3 border-t border-line pt-3">
        {creating ? (
          <form className="flex flex-col gap-3" onSubmit={create}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="club-name" className="text-[14px] font-medium text-text">
                Club name
              </label>
              <input
                id="club-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="slow mornings"
                maxLength={60}
                className={field}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="club-topic" className="text-[14px] font-medium text-text">
                Topic <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="club-topic"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="what this club is for"
                maxLength={200}
                className={field}
              />
            </div>
            <label className="flex items-center gap-2.5 text-[14px] text-text">
              <input
                type="checkbox"
                checked={approval}
                onChange={(event) => setApproval(event.target.checked)}
                className="size-4 accent-[var(--accent)]"
              />
              Ask me before someone joins
            </label>
            {error ? (
              <p role="alert" className="text-[14px] text-alert">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={createBusy}>
                {createBusy ? <Loader2 size={15} className="animate-spin" /> : null}
                Create club
              </Button>
              <Button type="button" variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={cn(
              'flex w-full items-center justify-center gap-2 rounded-sm border border-dashed border-line py-3 text-[14px] font-medium text-muted',
              'transition-colors duration-150 hover:border-muted/60 hover:text-text',
            )}
          >
            <Plus size={14} strokeWidth={2.4} />
            Start a club
          </button>
        )}
      </div>
    </Modal>
  );
}
