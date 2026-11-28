import React from 'react';
import { MessageSquare, Moon, Sun } from 'lucide-react';
import type { AppTab } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  hasStudySet: boolean;
  onToggleTutor: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; requiresSet: boolean }> = [
  { id: 'studio', label: 'Studio', requiresSet: false },
  { id: 'flashcards', label: 'Flashcards', requiresSet: true },
  { id: 'mindmap', label: 'Mind Map', requiresSet: true },
  { id: 'quiz', label: 'Quiz', requiresSet: true },
  { id: 'progress', label: 'Progress', requiresSet: true },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  hasStudySet,
  onToggleTutor,
  isDark,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 font-bold text-lg tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-blue-600 dark:text-blue-400 shrink-0"
          >
            <rect x="2.5" y="3.5" width="8.5" height="8.5" rx="2" fill="currentColor" />
            <rect
              x="13"
              y="3.5"
              width="8.5"
              height="8.5"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
            />
            <rect
              x="2.5"
              y="14"
              width="8.5"
              height="6.5"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M13 17.25H21.5M17.25 14V20.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span>LearnFlow AI</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const disabled = item.requiresSet && !hasStudySet;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                  isActive
                    ? 'text-slate-900 dark:text-slate-100'
                    : disabled
                      ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {isDark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTutor}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>AI Tutor</span>
          </button>
        </div>
      </div>
    </header>
  );
};
