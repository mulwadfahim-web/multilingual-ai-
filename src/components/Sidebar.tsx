import { useState } from 'react';
import {
  Check,
  Globe,
  Info,
  MessageSquare,
  Palette,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onRequestClearHistory: () => void;
  onOpenSettings: (tab: 'language' | 'appearance' | 'about') => void;
}

export function DoomLogo() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-gradient-to-br from-slate-900 via-cyan-950 to-slate-900 text-cyan-300 shadow-sm">
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
        <circle
          cx="12"
          cy="12"
          r="4.25"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="2.5 2"
        />
        <path
          d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpenMobile,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onRequestClearHistory,
  onOpenSettings,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filteredConversations = conversations.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      conv.title.toLowerCase().includes(q) ||
      conv.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  const startEditing = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitEdit = () => {
    if (editingId && editingTitle.trim()) {
      onRenameConversation(editingId, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const sidebarContent = (
    <aside className="flex h-full w-[280px] flex-col border-r border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-[#070C12]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-cyan-500/20">
        <div className="flex items-center gap-3 min-w-0">
          <DoomLogo />
          <div className="min-w-0">
            <div className="font-display text-base font-bold uppercase tracking-[0.12em] text-slate-900 dark:text-white truncate">
              DOOM AI
            </div>
            <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400/80 truncate">
              One AI. Every Language.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat & Search */}
      <div className="p-3 space-y-2.5 border-b border-slate-100 dark:border-cyan-500/15">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-gradient-to-r from-sky-600 via-cyan-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-cyan-400/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter chat history"
            aria-label="Search chat history"
            className="w-full rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#0B1219] py-2 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Recent Chats / Chat History */}
      <div className="flex-1 overflow-y-auto polyglot-scroll px-3 py-2.5">
        <div className="flex items-center justify-between px-1.5 py-1.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-cyan-400/80">
            Recent Chats
          </span>
          {conversations.length > 0 && (
            <button
              type="button"
              onClick={onRequestClearHistory}
              className="font-mono text-[11px] text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {filteredConversations.length === 0 ? (
          <div className="mt-2 rounded-xl border border-dashed border-slate-200 dark:border-cyan-500/20 px-3 py-5 text-center">
            <MessageSquare className="mx-auto h-5 w-5 text-slate-400 dark:text-cyan-400/50" />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {conversations.length === 0
                ? 'Start a chat to log your conversation history.'
                : 'No chats match your filter.'}
            </p>
          </div>
        ) : (
          <ul className="mt-1 space-y-1.5">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isEditing = editingId === conv.id;

              return (
                <li key={conv.id}>
                  {isEditing ? (
                    <div className="flex items-center gap-1 rounded-xl border border-cyan-500/60 bg-slate-50 dark:bg-[#0E1822] p-1.5">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        autoFocus
                        aria-label="Conversation title"
                        className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={commitEdit}
                        aria-label="Save title"
                        className="rounded-md p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        aria-label="Cancel rename"
                        className="rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                        isActive
                          ? 'border-cyan-500/50 bg-cyan-50/70 dark:bg-cyan-950/35 text-slate-900 dark:text-white'
                          : 'border-slate-100 dark:border-cyan-500/10 bg-transparent text-slate-700 dark:text-slate-300 hover:border-slate-200 dark:hover:border-cyan-500/30 hover:bg-slate-50 dark:hover:bg-[#0B131C]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          onCloseMobile();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <MessageSquare
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium">{conv.title}</div>
                          <div className="truncate text-[10px] font-mono tabular-nums text-slate-500 dark:text-cyan-400/70">
                            {conv.messages.length} MSG{conv.messages.length === 1 ? '' : 'S'} ·{' '}
                            {conv.targetLanguage.toUpperCase()}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => startEditing(conv)}
                          aria-label={`Rename ${conv.title}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-cyan-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conv.id)}
                          aria-label={`Delete ${conv.title}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Settings & About footer links */}
      <nav
        aria-label="Workspace settings"
        className="border-t border-slate-200 dark:border-cyan-500/20 p-3 space-y-1"
      >
        <button
          type="button"
          onClick={() => {
            onOpenSettings('language');
            onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0D1620] hover:dark:text-cyan-300 transition-colors"
        >
          <Globe className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="truncate">Language Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings('appearance');
            onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0D1620] hover:dark:text-cyan-300 transition-colors"
        >
          <Palette className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="truncate">Appearance Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings('about');
            onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0D1620] hover:dark:text-cyan-300 transition-colors"
        >
          <Info className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="truncate">About</span>
        </button>
      </nav>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
