import { Compass, MessageCircle, Plus, Settings } from 'lucide-react';
import { cn } from '../lib/cn';

export function BottomNav({
  chatsActive,
  onChats,
  onSettings,
  onClubs,
  onNew,
  settingsOpen,
}: {
  chatsActive: boolean;
  onChats: () => void;
  onSettings: () => void;
  onClubs: () => void;
  onNew: () => void;
  settingsOpen: boolean;
}) {
  const items = [
    { id: 'chats', label: 'Chats', icon: MessageCircle, onPick: onChats },
    { id: 'clubs', label: 'Clubs', icon: Compass, onPick: onClubs },
    { id: 'create', label: 'New', icon: Plus, onPick: onNew },
    { id: 'settings', label: 'Settings', icon: Settings, onPick: onSettings },
  ] as const;

  return (
    <nav
      aria-label="Main"
      className="shrink-0 px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-1 md:hidden"
    >
      <ul className="elev-2 mx-auto flex w-fit items-center gap-1 rounded-full border border-line/70 bg-surface/90 p-1.5 backdrop-blur-md">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'settings' ? settingsOpen : item.id === 'chats' ? chatsActive : false;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                onClick={item.onPick}
                className={cn(
                  'jelly grid size-10 place-items-center rounded-full',
                  isActive
                    ? 'bg-accent text-accent-ink shadow-[0_8px_20px_-12px_rgb(var(--accent-glow)/0.85)]'
                    : 'text-muted hover:bg-surface2 hover:text-text',
                )}
              >
                <span key={isActive ? 'on' : 'off'} className={cn('grid place-items-center', isActive && 'anim-jelly')}>
                  <Icon size={19} strokeWidth={isActive ? 2.3 : 1.8} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
