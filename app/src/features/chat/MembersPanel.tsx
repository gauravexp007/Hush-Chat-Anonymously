import { useState } from 'react';
import { Ban, Loader2, MicOff, Shield, UserMinus } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Avatar } from '../../components/ui/Avatar';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Person, Role } from '../../lib/types';

export function MembersPanel({
  open,
  onClose,
  people,
  meId,
  roomId,
  role,
  notify,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  people: Person[];
  meId: string;
  roomId: string;
  role: Role;
  notify: (text: string) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState('');
  const canModerate = role === 'creator' || role === 'moderator';

  async function act(person: Person, action: 'mute' | 'kick' | 'ban') {
    setBusy(`${person.id}-${action}`);
    try {
      await api.moderate(roomId, person.id, action);
      notify(
        action === 'mute'
          ? `${person.mask} cannot talk for 15 minutes.`
          : action === 'kick'
            ? `${person.mask} left the room.`
            : `${person.mask} is banned.`,
      );
      onChanged();
    } catch {
      notify('That did not work.');
    } finally {
      setBusy('');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      label="People in this room"
      title="People here"
      subtitle={
        canModerate
          ? 'You can mute, remove or ban a mask. The host cannot be removed.'
          : 'A mask is all you see. Block one from the message menu.'
      }
    >
      <ul className="divide-y divide-line/70">
        {people.map((person, index) => {
          const mine = person.id === meId;
          const protectedRole = person.role === 'creator';
          return (
            <li
              key={person.id}
              className="anim-fade flex items-center gap-3 py-2.5"
              style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
            >
              <Avatar mask={person.mask} color={person.color} size={34} online={person.online} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[16px] text-text">
                  {person.mask}
                  {mine ? <span className="text-[13px] text-muted">you</span> : null}
                  {person.role !== 'member' ? (
                    <span
                      className={cn(
                        'rounded-xs border border-line px-1 py-px text-[12px] capitalize text-muted',
                      )}
                    >
                      {person.role === 'creator' ? 'host' : 'mod'}
                    </span>
                  ) : null}
                </p>
                <p className="text-[13px] text-muted">
                  {person.online ? 'here now' : 'away'}
                </p>
              </div>

              {canModerate && !mine && !protectedRole ? (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Mute ${person.mask}`}
                    title="Mute for 15 minutes"
                    onClick={() => void act(person, 'mute')}
                    className="grid size-8 place-items-center rounded-full border border-line text-muted transition-colors duration-150 hover:text-text"
                  >
                    {busy === `${person.id}-mute` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <MicOff size={13} strokeWidth={2} />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Kick ${person.mask}`}
                    title="Remove from this room"
                    onClick={() => void act(person, 'kick')}
                    className="grid size-8 place-items-center rounded-full border border-line text-muted transition-colors duration-150 hover:text-text"
                  >
                    {busy === `${person.id}-kick` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <UserMinus size={13} strokeWidth={2} />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Ban ${person.mask}`}
                    title="Ban from this room"
                    onClick={() => void act(person, 'ban')}
                    className="grid size-8 place-items-center rounded-full border border-alert/40 text-alert transition-colors duration-150 hover:bg-surface2"
                  >
                    {busy === `${person.id}-ban` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Ban size={13} strokeWidth={2} />
                    )}
                  </button>
                </div>
              ) : (
                <Shield size={14} strokeWidth={2} className="shrink-0 text-muted/50" aria-hidden />
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
