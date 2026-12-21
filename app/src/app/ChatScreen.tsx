import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, MessageSquarePlus, Plus } from 'lucide-react';
import { ChatHeader } from '../features/chat/ChatHeader';
import { ChatList } from '../features/chat/ChatList';
import { MessageList } from '../features/chat/MessageList';
import { Composer } from '../features/chat/Composer';
import { DrawPad } from '../features/chat/DrawPad';
import { BottomNav } from './Nav';
import { SettingsDialog } from '../features/settings/SettingsDialog';
import { NewRoomDialog } from '../features/rooms/NewRoomDialog';
import { NicknamePrompt } from '../features/rooms/NicknamePrompt';
import { ClubExplorer } from '../features/clubs/ClubExplorer';
import { MembersPanel } from '../features/chat/MembersPanel';
import { Button } from '../components/ui/Button';
import { HushMark } from '../components/Brand';
import { useChat, useOnline } from '../lib/useChat';
import { useSession } from '../lib/session';
import { api } from '../lib/api';
import { loadPrefs, playPing } from '../lib/prefs';
import { cn } from '../lib/cn';
import type { Person, Room, ThemeName } from '../lib/types';
import type { WallpaperId } from '../lib/wallpaper';

interface Props {
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
  wallpaper: WallpaperId;
  onWallpaper: (id: WallpaperId) => void;
  notify: (text: string) => void;
}

type Dialog = 'new' | 'clubs' | 'settings' | 'people' | null;

export function ChatScreen({ theme, onTheme, wallpaper, onWallpaper, notify }: Props) {
  const { user } = useSession();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIds, setSearchIds] = useState<string[]>([]);
  const [drawOpen, setDrawOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [asking, setAsking] = useState<Room | null>(null);
  const [nickBusy, setNickBusy] = useState(false);
  const [nickError, setNickError] = useState('');
  // Settings previews a theme on tap. The saved theme changes only on Save.
  const [previewTheme, setPreviewTheme] = useState<ThemeName | null>(null);
  const shownTheme = dialog === 'settings' && previewTheme ? previewTheme : theme;
  const [listCollapsed, setListCollapsed] = useState(() => {
    try {
      return localStorage.getItem('hush-list-collapsed') === '1';
    } catch {
      return false;
    }
  });

  const setCollapsed = useCallback((next: boolean) => {
    setListCollapsed(next);
    try {
      localStorage.setItem('hush-list-collapsed', next ? '1' : '0');
    } catch {
      /* private mode: keep the choice for this visit only */
    }
  }, []);

  const toggleList = useCallback(() => setCollapsed(!listCollapsed), [setCollapsed, listCollapsed]);

  useEffect(() => {
    if (dialog !== 'settings') setPreviewTheme(null);
  }, [dialog]);
  const online = useOnline();
  const reduced = useReducedMotion();
  const refreshTimer = useRef<number | null>(null);
  const roomsRef = useRef<Room[]>([]);
  roomsRef.current = rooms;

  const loadRooms = useCallback(async (): Promise<Room[]> => {
    try {
      const { rooms: list } = await api.rooms();
      setRooms(list);
      roomsRef.current = list;
      setActiveRoomId((current) =>
        current && list.some((room) => room.id === current) ? current : '',
      );
      return list;
    } catch {
      /* the header shows an offline bar; keep the last list */
      return roomsRef.current;
    } finally {
      setRoomsLoaded(true);
    }
  }, []);

  // A QR code or invite link opens the app with ?join=CODE.
  useEffect(() => {
    const param = new URLSearchParams(location.search).get('join');
    if (!param) return;
    setJoinCode(param.toUpperCase().slice(0, 12));
    setDialog('new');
    history.replaceState({}, '', location.pathname);
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const onRoomsDirty = useCallback(() => {
    if (refreshTimer.current) return;
    refreshTimer.current = window.setTimeout(() => {
      refreshTimer.current = null;
      void loadRooms();
    }, 400);
  }, [loadRooms]);

  useEffect(() => () => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
  }, []);

  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? null;
  const chat = useChat(activeRoomId, user?.id ?? '', onRoomsDirty);

  const people = useMemo(() => {
    const map = new Map<string, Person>();
    chat.people.forEach((person) => map.set(person.id, person));
    return map;
  }, [chat.people]);

  const peopleList = chat.people;

  const onlineCount = useMemo(
    () => peopleList.filter((person) => person.online || person.id === user?.id).length,
    [peopleList, user?.id],
  );

  const enterRoom = useCallback((roomId: string) => {
    setActiveRoomId(roomId);
    setDrawOpen(false);
    setSearchQuery('');
    setSearchIds([]);
  }, []);

  const defaultNickname = (user?.nickname ?? '').trim() || user?.username || '';
  const askNickname = user?.nicknameMode === 'ask';

  /** Enter with the saved nickname when the person does not want to be asked. */
  const enterWithDefault = useCallback(
    async (room: Room) => {
      const name = defaultNickname;
      if (name.length >= 2) {
        try {
          await api.setNickname(room.id, name);
          setRooms((current) =>
            current.map((item) => (item.id === room.id ? { ...item, nickname: name } : item)),
          );
          enterRoom(room.id);
          return;
        } catch {
          /* fall back to asking */
        }
      }
      setNickError('');
      setAsking(room);
    },
    [defaultNickname, enterRoom],
  );

  /** Enter a room only after the person has a nickname for it. */
  const openChat = useCallback(
    (roomId: string) => {
      const room = roomsRef.current.find((item) => item.id === roomId);
      if (room && !(room.nickname ?? '').trim()) {
        if (askNickname) {
          setNickError('');
          setAsking(room);
        } else {
          void enterWithDefault(room);
        }
        return;
      }
      enterRoom(roomId);
    },
    [enterRoom, askNickname, enterWithDefault],
  );

  const joined = useCallback(
    async (roomId: string) => {
      setDialog(null);
      const list = await loadRooms();
      const room = list.find((item) => item.id === roomId);
      if (room && !(room.nickname ?? '').trim()) {
        if (askNickname) {
          setNickError('');
          setAsking(room);
        } else {
          await enterWithDefault(room);
        }
        return;
      }
      enterRoom(roomId);
      notify('You are in.');
    },
    [loadRooms, enterRoom, notify, askNickname, enterWithDefault],
  );

  // Soft tone for new messages in the open room, when sounds are on.
  const seenRoom = useRef('');
  const seenCount = useRef(0);
  useEffect(() => {
    const msgs = chat.messages;
    if (seenRoom.current !== activeRoomId) {
      seenRoom.current = activeRoomId;
      seenCount.current = msgs.length;
      return;
    }
    if (msgs.length > seenCount.current && seenCount.current >= 0) {
      const last = msgs[msgs.length - 1];
      if (
        last?.fresh &&
        last.authorId &&
        last.authorId !== user?.id &&
        loadPrefs().sounds
      ) {
        playPing();
      }
    }
    seenCount.current = msgs.length;
  }, [chat.messages, activeRoomId, user?.id]);

  async function saveNickname(name: string) {
    if (!asking) return;
    setNickBusy(true);
    setNickError('');
    try {
      await api.setNickname(asking.id, name);
      setRooms((current) =>
        current.map((item) => (item.id === asking.id ? { ...item, nickname: name } : item)),
      );
      enterRoom(asking.id);
      setAsking(null);
      notify('You are in.');
    } catch (caught) {
      setNickError(caught instanceof Error ? caught.message : 'That did not work.');
    } finally {
      setNickBusy(false);
    }
  }

  const markAllRead = useCallback(async () => {
    const unread = roomsRef.current.filter((room) => room.unread > 0);
    if (!unread.length) return;
    setRooms((current) => current.map((room) => ({ ...room, unread: 0 })));
    await Promise.all(unread.map((room) => api.read(room.id).catch(() => undefined)));
    notify('All chats marked read.');
    void loadRooms();
  }, [loadRooms, notify]);

  /* The tab title counts unread messages, so a hidden tab still tells. */
  const unreadTotal = useMemo(
    () => rooms.reduce((sum, room) => sum + Math.max(0, room.unread), 0),
    [rooms],
  );
  useEffect(() => {
    document.title = unreadTotal > 0 ? `(${unreadTotal}) hush` : 'hush';
  }, [unreadTotal]);

  async function search(q: string) {
    setSearchQuery(q);
    if (!q.trim() || !activeRoom) {
      setSearchIds([]);
      return;
    }
    try {
      const { messageIds } = await api.search(activeRoom.id, q.trim());
      setSearchIds(messageIds);
    } catch {
      setSearchIds([]);
    }
  }

  async function leaveRoom() {
    if (!activeRoom) return;
    const ok = window.confirm(`Leave “${activeRoom.name}”? Your messages stay for the room.`);
    if (!ok) return;
    await api.leaveRoom(activeRoom.id).catch(() => undefined);
    notify('You left the room.');
    setRooms((current) => current.filter((room) => room.id !== activeRoom.id));
    setActiveRoomId('');
    await loadRooms();
  }

  const hasRooms = rooms.length > 0;

  return (
    <div
      data-theme={shownTheme}
      className="theme-grad flex h-dvh flex-col overflow-hidden bg-bg p-3 text-text"
    >
      {/* The mark and the name sit at the top centre of the whole page. */}
      <header className="flex shrink-0 items-center justify-center gap-2 pb-2.5 pt-0.5">
        <HushMark className="size-8" />
        <span className="luxe-word leading-none text-[26px]">hush</span>
      </header>

      <div className="flex min-h-0 flex-1 gap-3">
      <div
        className={cn(
          'elev-2 theme-grad hidden shrink-0 overflow-hidden rounded-[26px] border border-line transition-[width] duration-[460ms] ease-[cubic-bezier(.34,1.32,.64,1)] will-change-[width] md:block',
          listCollapsed ? 'w-[84px]' : 'w-[360px]',
        )}
      >
        <ChatList
          rooms={rooms}
          activeId={activeRoomId}
          onNew={() => setDialog('new')}
          onSettings={() => setDialog('settings')}
          onSectionChange={() => setDialog(null)}
          onExploreClubs={() => setDialog('clubs')}
          onMarkAllRead={() => void markAllRead()}
          onSelect={(roomId) => {
            setDialog(null);
            openChat(roomId);
          }}
          collapsed={listCollapsed}
          onToggleCollapse={toggleList}
          onExpand={() => setCollapsed(false)}
        />
      </div>

      {/* The picked theme lives in the chat area: the chat list and the open chat. */}
      <div className="elev-2 theme-grad flex min-w-0 flex-1 flex-col overflow-hidden rounded-[26px] border border-line bg-bg">
        {!online ? (
          <div className="flex items-center gap-2 border-b border-line bg-surface2 px-4 py-2 text-[14px] text-muted">
            <AlertTriangle size={14} strokeWidth={2} className="text-alert" />
            You are offline. Sending is paused until the connection returns.
          </div>
        ) : null}

        <motion.div
          key={
            dialog === 'settings'
              ? 'settings'
              : activeRoom?.id ?? (hasRooms ? 'list' : 'empty')
          }
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.992 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            reduced
              ? { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
              : { type: 'spring', stiffness: 420, damping: 24, mass: 0.75 }
          }
          className="flex min-h-0 flex-1 flex-col"
        >
        {dialog === 'settings' ? (
          <SettingsDialog
            open
            onClose={() => setDialog(null)}
            theme={theme}
            onTheme={(next) => {
              onTheme(next);
              setPreviewTheme(null);
            }}
            onPreviewTheme={setPreviewTheme}
            wallpaper={wallpaper}
            onWallpaper={onWallpaper}
            notify={notify}
            onRoomsChanged={loadRooms}
          />
        ) : activeRoom ? (
          <>
            <div className="relative flex min-h-0 flex-1 flex-col">
            <ChatHeader
              room={activeRoom}
              members={peopleList}
              onlineCount={onlineCount}
              onOpenList={() => setActiveRoomId('')}
              onSearch={search}
              searchQuery={searchQuery}
              matchCount={searchIds.length}
              onLeave={leaveRoom}
              onOpenPeople={() => setDialog('people')}
              onDraw={() => setDrawOpen(true)}
              notify={notify}
            />

            <MessageList
              messages={chat.messages}
              peopleById={Object.fromEntries(people)}
              meId={user?.id ?? ''}
              typingUserIds={chat.typingUserIds}
              status={chat.status}
              wallpaper={wallpaper}
              canModerate={(activeRoom?.role ?? 'member') !== 'member'}
              highlightIds={searchIds}
              searchQuery={searchQuery}
              onReact={chat.react}
              onReply={(message) => chat.setReplyTo(message)}
              onRetry={chat.reload}
              notify={notify}
              onBlock={async (person) => {
                if (!activeRoom) return;
                await api.block(activeRoom.id, person.id).catch(() => undefined);
                notify(`You blocked ${person.mask}.`);
                chat.reload();
              }}
              onReport={async (person, messageId) => {
                if (!activeRoom) return;
                await api
                  .report(activeRoom.id, {
                    targetId: person.id,
                    messageId,
                    reason: 'Reported from the room.',
                  })
                  .catch(() => undefined);
                notify('Report sent. A host sees it.');
              }}
              onDelete={async (messageId) => {
                notify('Message deleted.');
                await chat.remove(messageId);
              }}
            />
            </div>

            <DrawPad
              open={drawOpen}
              onClose={() => setDrawOpen(false)}
              onSend={(url) => chat.send(url, 'image')}
              notify={notify}
            />

            <Composer
              onSend={chat.send}
              onDraw={() => setDrawOpen(true)}
              onTyping={chat.notifyTyping}
              replyTo={chat.replyTo}
              replyToMask={
                chat.replyTo?.authorId ? people.get(chat.replyTo.authorId)?.mask : undefined
              }
              onCancelReply={() => chat.setReplyTo(null)}
              notify={notify}
              disabled={!online || chat.muted}
              muted={chat.muted}
            />
          </>
        ) : hasRooms ? (
          <>
            <div className="min-h-0 flex-1 p-3 md:hidden">
              <div className="h-full overflow-hidden rounded-[26px] border border-line bg-surface elev-2">
                <ChatList
                  rooms={rooms}
                  activeId={activeRoomId}
                  onNew={() => setDialog('new')}
                  onSettings={() => setDialog('settings')}
                  onSectionChange={() => setDialog(null)}
                  onExploreClubs={() => setDialog('clubs')}
                  onMarkAllRead={() => void markAllRead()}
                  onSelect={(roomId) => {
                    setDialog(null);
                    openChat(roomId);
                  }}
                />
              </div>
            </div>
            <div className="hidden min-h-0 flex-1 flex-col items-center justify-center px-6 text-center md:flex">
              <div
                aria-hidden
                className="grid size-14 place-items-center rounded-full border border-line bg-surface text-muted"
              >
                <MessageSquarePlus size={24} strokeWidth={1.6} />
              </div>
              <h1 className="display mt-4 text-2xl font-semibold">Pick a chat</h1>
              <p className="mt-1.5 max-w-[34ch] text-[16px] leading-relaxed text-muted">
                Choose a room or club on the left to open it. Chats with new messages are at the
                top.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Button onClick={() => setDialog('new')}>
                  <Plus size={16} strokeWidth={2.4} />
                  New room
                </Button>
                <Button variant="quiet" onClick={() => setDialog('clubs')}>
                  Explore clubs
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
            {!roomsLoaded ? (
              <div className="w-full max-w-sm animate-pulse space-y-3" aria-hidden>
                <div className="mx-auto size-14 rounded-full bg-surface2" />
                <div className="mx-auto h-4 w-40 rounded-full bg-surface2" />
                <div className="mx-auto h-3 w-56 rounded-full bg-surface2" />
              </div>
            ) : (
              <>
                <div
                  aria-hidden
                  className="grid size-14 place-items-center rounded-full border border-line bg-surface text-muted"
                >
                  <MessageSquarePlus size={24} strokeWidth={1.6} />
                </div>
                <h1 className="display mt-4 text-2xl font-semibold">No rooms yet</h1>
                <p className="mt-1.5 max-w-[34ch] text-[16px] leading-relaxed text-muted">
                  Start a private room and share its code, or join a club and see who is around.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => setDialog('new')}>
                    <Plus size={16} strokeWidth={2.4} />
                    New room
                  </Button>
                  <Button variant="quiet" onClick={() => setDialog('clubs')}>
                    Explore clubs
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
        </motion.div>

        {activeRoom && dialog !== 'settings' ? null : (
          <BottomNav
            chatsActive={!activeRoom}
            settingsOpen={dialog === 'settings'}
            onSettings={() => setDialog((current) => (current === 'settings' ? null : 'settings'))}
            onClubs={() => setDialog('clubs')}
            onNew={() => setDialog('new')}
            onChats={() => {
              setDialog(null);
              setActiveRoomId('');
            }}
          />
        )}
      </div>
      </div>

      {/* Popups that belong to the chat take the chat theme too. */}
      <div data-theme={shownTheme}>
      <NewRoomDialog
        open={dialog === 'new'}
        onClose={() => {
          setDialog(null);
          setJoinCode('');
        }}
        notify={notify}
        onJoined={joined}
        username={user?.username ?? ''}
        defaultNickname={defaultNickname}
        askNickname={askNickname}
        initialCode={joinCode}
      />

      <NicknamePrompt
        open={asking !== null}
        roomName={asking?.name ?? ''}
        username={user?.username ?? ''}
        initialName={defaultNickname}
        busy={nickBusy}
        error={nickError}
        onSubmit={(name) => void saveNickname(name)}
        onClose={() => {
          if (nickBusy) return;
          setNickError('');
          setAsking(null);
          setDialog(null);
        }}
      />

      <MembersPanel
        open={dialog === 'people'}
        onClose={() => setDialog(null)}
        people={peopleList}
        meId={user?.id ?? ''}
        roomId={activeRoomId}
        role={activeRoom?.role ?? 'member'}
        notify={notify}
        onChanged={() => {
          chat.reload();
          void loadRooms();
        }}
      />

      <ClubExplorer
        open={dialog === 'clubs'}
        onClose={() => setDialog(null)}
        notify={notify}
        onJoined={joined}
      />
      </div>

    </div>
  );
}
