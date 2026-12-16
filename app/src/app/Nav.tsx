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
      className="shrink-0 border-t border-line bg-surface px-2 pb-[max(6px,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="flex items-stretch justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'settings' ? settingsOpen : item.id === 'chats' ? chatsActive : false;
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={item.onPick}
                className="group flex h-16 w-full flex-col items-center justify-center gap-1 rounded-sm transition-colors duration-200 ease-[cubic-bezier(.16,1,.3,1)]"
              >
                <span
                  className={cn(
                    'grid h-7 w-12 place-items-center rounded-full transition-[background-color,color,transform] duration-300 ease-[cubic-bezier(.16,1,.3,1)] group-active:scale-90',
                    isActive ? 'scale-100 bg-accent text-accent-ink' : 'scale-95 text-muted',
                  )}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[10px] font-medium leading-tight transition-colors duration-200',
                    isActive ? 'bg-accent/15 text-accent' : 'text-muted',
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
