import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlashcardsWorkspace } from './components/FlashcardsWorkspace';
import { Header } from './components/Header';
import { MindMapWorkspace } from './components/MindMapWorkspace';
import { ProgressDashboard } from './components/ProgressDashboard';
import { StudioHome } from './components/StudioHome';
import { TutorDrawer } from './components/TutorDrawer';
import { QuizWorkspace } from './components/QuizWorkspace';
import type { AppTab, Flashcard, MasteryLevel, MindMapNode, QuizScore, StudySet } from './types';

const STORAGE_KEY = 'learnflow_ai_recent_sets_v1';
const THEME_STORAGE_KEY = 'learnflow_ai_theme';

function loadInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function isValidStudySet(value: unknown): value is StudySet {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StudySet>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.topic === 'string' &&
    Array.isArray(candidate.flashcards) &&
    Boolean(candidate.mindMap) &&
    typeof candidate.mindMap?.id === 'string'
  );
}

function loadRecentSets(): StudySet[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidStudySet).map((set) => ({
      ...set,
      subTopics: Array.isArray(set.subTopics) ? set.subTopics : [],
      quizScores: Array.isArray(set.quizScores) ? set.quizScores : [],
    }));
  } catch {
    return [];
  }
}

function appendChildrenToNode(
  node: MindMapNode,
  parentId: string,
  newChildren: MindMapNode[]
): MindMapNode {
  if (node.id === parentId) {
    return {
      ...node,
      children: [...(node.children ?? []), ...newChildren],
    };
  }
  return {
    ...node,
    children: (node.children ?? []).map((child) =>
      appendChildrenToNode(child, parentId, newChildren)
    ),
  };
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => loadInitialDarkMode());
  const [recentSets, setRecentSets] = useState<StudySet[]>(() => loadRecentSets());
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [isTutorOpen, setIsTutorOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const activeSet = useMemo(() => {
    if (!activeSetId) return null;
    return recentSets.find((s) => s.id === activeSetId) ?? null;
  }, [recentSets, activeSetId]);

  const activeCard = useMemo(() => {
    const cards = Array.isArray(activeSet?.flashcards) ? activeSet.flashcards : [];
    if (cards.length === 0) return null;
    return cards.find((c) => c.id === activeCardId) ?? cards[0] ?? null;
  }, [activeSet, activeCardId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recentSets.slice(0, 8)));
    } catch {
      // Ignore storage quota issues
    }
  }, [recentSets]);

  const updateActiveSet = useCallback(
    (updater: (set: StudySet) => StudySet) => {
      if (!activeSetId) return;
      setRecentSets((prev) =>
        prev.map((item) => (item.id === activeSetId ? updater(item) : item))
      );
    },
    [activeSetId]
  );

  const handleStudySetGenerated = useCallback((newSet: StudySet) => {
    if (!isValidStudySet(newSet)) return;
    setRecentSets((prev) => [newSet, ...prev.filter((s) => s.id !== newSet.id)].slice(0, 8));
    setActiveSetId(newSet.id);
    setActiveCardId(newSet.flashcards[0]?.id ?? null);
    setActiveTab('flashcards');
  }, []);

  const handleOpenRecentSet = useCallback((set: StudySet) => {
    if (!isValidStudySet(set)) return;
    setActiveSetId(set.id);
    setActiveCardId(set.flashcards[0]?.id ?? null);
    setActiveTab('flashcards');
  }, []);

  const handleDeleteRecentSet = useCallback(
    (id: string) => {
      setRecentSets((prev) => prev.filter((s) => s.id !== id));
      if (activeSetId === id) {
        setActiveSetId(null);
        setActiveCardId(null);
        setActiveTab('studio');
      }
    },
    [activeSetId]
  );

  const handleUpdateMastery = useCallback(
    (cardId: string, mastery: MasteryLevel) => {
      updateActiveSet((set) => ({
        ...set,
        flashcards: set.flashcards.map((card) =>
          card.id === cardId ? { ...card, mastery } : card
        ),
      }));
    },
    [updateActiveSet]
  );

  const handleAddFlashcards = useCallback(
    (newCards: Flashcard[]) => {
      updateActiveSet((set) => ({
        ...set,
        flashcards: [...set.flashcards, ...newCards],
      }));
    },
    [updateActiveSet]
  );

  const handleExpandMindMapNode = useCallback(
    (parentId: string, newChildren: MindMapNode[]) => {
      updateActiveSet((set) => ({
        ...set,
        mindMap: appendChildrenToNode(set.mindMap, parentId, newChildren),
      }));
    },
    [updateActiveSet]
  );

  const handleQuizCompleted = useCallback(
    (score: QuizScore) => {
      updateActiveSet((set) => ({
        ...set,
        quizScores: [...set.quizScores, score],
      }));
    },
    [updateActiveSet]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 transition-colors duration-150">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasStudySet={Boolean(activeSet)}
        onToggleTutor={() => setIsTutorOpen((prev) => !prev)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <main className="flex-1">
        {activeTab === 'studio' || !activeSet ? (
          <StudioHome
            onStudySetGenerated={handleStudySetGenerated}
            recentSets={recentSets}
            onOpenRecentSet={handleOpenRecentSet}
            onDeleteRecentSet={handleDeleteRecentSet}
          />
        ) : activeTab === 'flashcards' ? (
          <FlashcardsWorkspace
            studySet={activeSet}
            activeCardId={activeCardId}
            onActiveCardChange={setActiveCardId}
            onUpdateMastery={handleUpdateMastery}
            onAddFlashcards={handleAddFlashcards}
            onGoToMindMap={() => setActiveTab('mindmap')}
          />
        ) : activeTab === 'mindmap' ? (
          <MindMapWorkspace
            studySet={activeSet}
            isDark={isDark}
            onExpandNode={handleExpandMindMapNode}
            onAddFlashcards={handleAddFlashcards}
            onGoToFlashcards={(cardId) => {
              if (cardId) setActiveCardId(cardId);
              setActiveTab('flashcards');
            }}
          />
        ) : activeTab === 'quiz' ? (
          <QuizWorkspace
            studySet={activeSet}
            onQuizCompleted={handleQuizCompleted}
            onGoToProgress={() => setActiveTab('progress')}
          />
        ) : (
          <ProgressDashboard
            studySet={activeSet}
            isDark={isDark}
            onReviewCard={(cardId) => {
              setActiveCardId(cardId);
              setActiveTab('flashcards');
            }}
            onStartQuiz={() => setActiveTab('quiz')}
          />
        )}
      </main>

      <TutorDrawer
        isOpen={isTutorOpen}
        onClose={() => setIsTutorOpen(false)}
        studySet={activeSet}
        activeCard={activeCard}
      />
    </div>
  );
}
