import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCw,
  Shuffle,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { generateMoreFlashcardsApi } from '../services/api';
import type { DifficultyLevel, Flashcard, MasteryLevel, StudySet } from '../types';

interface FlashcardsWorkspaceProps {
  studySet: StudySet;
  activeCardId: string | null;
  onActiveCardChange: (cardId: string) => void;
  onUpdateMastery: (cardId: string, mastery: MasteryLevel) => void;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onGoToMindMap: () => void;
}

type MasteryFilter = 'all' | 'review' | 'mastered';

export const FlashcardsWorkspace: React.FC<FlashcardsWorkspaceProps> = ({
  studySet,
  activeCardId,
  onActiveCardChange,
  onUpdateMastery,
  onAddFlashcards,
  onGoToMindMap,
}) => {
  const [filter, setFilter] = useState<MasteryFilter>('all');
  const [isFlipped, setIsFlipped] = useState(false);
  const [isGeneratingMore, setIsGeneratingMore] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customFront, setCustomFront] = useState('');
  const [customBack, setCustomBack] = useState('');
  const [customExample, setCustomExample] = useState('');
  const [customDifficulty, setCustomDifficulty] = useState<DifficultyLevel>('Intermediate');

  const { playbackState, currentText, togglePlayPause, stop } = useAudioPlayer();

  const filteredCards = useMemo(() => {
    if (filter === 'review') {
      return studySet.flashcards.filter((c) => c.mastery === 'review' || c.mastery === 'unseen');
    }
    if (filter === 'mastered') {
      return studySet.flashcards.filter((c) => c.mastery === 'mastered');
    }
    return studySet.flashcards;
  }, [studySet.flashcards, filter]);

  const currentIndex = useMemo(() => {
    if (filteredCards.length === 0) return -1;
    const idx = filteredCards.findIndex((c) => c.id === activeCardId);
    return idx >= 0 ? idx : 0;
  }, [filteredCards, activeCardId]);

  const currentCard = currentIndex >= 0 ? filteredCards[currentIndex] : null;

  useEffect(() => {
    if (currentCard && currentCard.id !== activeCardId) {
      onActiveCardChange(currentCard.id);
    }
  }, [currentCard, activeCardId, onActiveCardChange]);

  const handleSelectCard = useCallback(
    (cardId: string) => {
      stop();
      setIsFlipped(false);
      onActiveCardChange(cardId);
    },
    [onActiveCardChange, stop]
  );

  const handlePrev = useCallback(() => {
    if (filteredCards.length <= 1 || currentIndex <= 0) return;
    handleSelectCard(filteredCards[currentIndex - 1].id);
  }, [filteredCards, currentIndex, handleSelectCard]);

  const handleNext = useCallback(() => {
    if (filteredCards.length <= 1 || currentIndex >= filteredCards.length - 1) return;
    handleSelectCard(filteredCards[currentIndex + 1].id);
  }, [filteredCards, currentIndex, handleSelectCard]);

  const handleShuffle = () => {
    if (filteredCards.length <= 1) return;
    const others = filteredCards.filter((c) => c.id !== currentCard?.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    if (pick) handleSelectCard(pick.id);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (currentCard && e.key === '1') {
        onUpdateMastery(currentCard.id, 'review');
      } else if (currentCard && e.key === '2') {
        onUpdateMastery(currentCard.id, 'familiar');
      } else if (currentCard && e.key === '3') {
        onUpdateMastery(currentCard.id, 'mastered');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, currentCard, onUpdateMastery]);

  const handleGenerateMore = async () => {
    setIsGeneratingMore(true);
    setGenerationError(null);
    try {
      const newCards = await generateMoreFlashcardsApi({
        topic: studySet.topic,
        summary: studySet.summary,
        existingFronts: studySet.flashcards.map((c) => c.front),
        count: 4,
      });
      onAddFlashcards(newCards);
      if (newCards[0]) {
        setFilter('all');
        handleSelectCard(newCards[0].id);
      }
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Failed to generate additional flashcards.'
      );
    } finally {
      setIsGeneratingMore(false);
    }
  };

  const handleAddCustomCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFront.trim() || !customBack.trim()) return;
    const newCard: Flashcard = {
      id: `custom-${Date.now()}`,
      subTopicTitle: currentCard?.subTopicTitle || studySet.subTopics[0]?.title || studySet.topic,
      front: customFront.trim(),
      back: customBack.trim(),
      keyTakeaway: customBack.trim().split('.')[0] + '.',
      example: customExample.trim() || 'Added by student.',
      difficulty: customDifficulty,
      mastery: 'unseen',
    };
    onAddFlashcards([newCard]);
    setCustomFront('');
    setCustomBack('');
    setCustomExample('');
    setShowCustomForm(false);
    setFilter('all');
    handleSelectCard(newCard.id);
  };

  const masteredCount = studySet.flashcards.filter((c) => c.mastery === 'mastered').length;
  const reviewCount = studySet.flashcards.filter(
    (c) => c.mastery === 'review' || c.mastery === 'unseen'
  ).length;

  const speechPayload = currentCard
    ? `${currentCard.front}. Answer: ${currentCard.back} Key takeaway: ${currentCard.keyTakeaway}`
    : '';
  const isThisCardAudio = currentText === speechPayload;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Study Set Header Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Recall Deck ·{' '}
            <span className="font-mono tabular-nums">
              {masteredCount}/{studySet.flashcards.length} Mastered
            </span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
            {studySet.topic}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-3xl leading-relaxed">
            {studySet.summary}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoToMindMap}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <GitBranch className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Open Mind Map</span>
          </button>
          <button
            type="button"
            onClick={handleGenerateMore}
            disabled={isGeneratingMore}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            {isGeneratingMore ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Generate 4 More</span>
          </button>
        </div>
      </div>

      {generationError && (
        <div
          role="alert"
          className="mt-4 px-4 py-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-sm text-red-700 dark:text-red-300 flex items-center justify-between"
        >
          <span>{generationError}</span>
          <button
            type="button"
            onClick={() => setGenerationError(null)}
            className="text-red-500 hover:text-red-800 dark:hover:text-red-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Two-Zone Educational Layout */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Stage */}
        <div className="lg:col-span-8 space-y-5">
          {currentCard ? (
            <>
              {/* Stage Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {String(currentIndex + 1).padStart(2, '0')} /{' '}
                    {String(filteredCards.length).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {currentCard.subTopicTitle}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentCard.difficulty}</span>
                </div>

                {/* Audio & Utility Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePlayPause(speechPayload)}
                    disabled={isThisCardAudio && playbackState === 'loading'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {isThisCardAudio && playbackState === 'loading' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                    ) : isThisCardAudio && playbackState === 'playing' ? (
                      <Pause className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    ) : isThisCardAudio && playbackState === 'paused' ? (
                      <Play className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    )}
                    <span>
                      {isThisCardAudio && playbackState === 'loading'
                        ? 'Loading Audio'
                        : isThisCardAudio && playbackState === 'playing'
                          ? 'Pause Audio'
                          : isThisCardAudio && playbackState === 'paused'
                            ? 'Resume Audio'
                            : 'Listen'}
                    </span>
                  </button>

                  {isThisCardAudio &&
                    (playbackState === 'playing' || playbackState === 'paused') && (
                      <button
                        type="button"
                        onClick={stop}
                        aria-label="Stop audio"
                        className="p-1.5 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Square className="w-3.5 h-3.5" />
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Shuffle</span>
                  </button>
                </div>
              </div>

              {/* 3D Interactive Flashcard */}
              <div className="perspective-1200">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsFlipped((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setIsFlipped((prev) => !prev);
                  }}
                  aria-label={isFlipped ? 'Show flashcard question' : 'Reveal flashcard answer'}
                  className={`relative w-full min-h-[380px] sm:min-h-[410px] cursor-pointer transition-transform duration-500 preserve-3d focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-2xl ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front Face */}
                  <div className="absolute inset-0 backface-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 flex flex-col justify-between shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        Question / Concept Prompt
                      </span>
                      <span>Click card or press Space to flip</span>
                    </div>

                    <div className="my-auto py-6">
                      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {currentCard.front}
                      </h2>
                    </div>

                    <div className="flex items-center justify-between pt-5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <span>Module: {currentCard.subTopicTitle}</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400">
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Reveal Answer
                      </span>
                    </div>
                  </div>

                  {/* Back Face */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 rounded-2xl p-7 sm:p-9 flex flex-col justify-between shadow-xs overflow-y-auto">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Explanation &amp; Synthesis
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Flip to Prompt
                      </span>
                    </div>

                    <div className="my-auto py-4 space-y-4">
                      <p className="text-base sm:text-lg text-slate-800 dark:text-slate-200 leading-relaxed">
                        {currentCard.back}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Key Takeaway
                          </p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {currentCard.keyTakeaway}
                          </p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Concrete Example
                          </p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {currentCard.example}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      Rate your recall confidence below (shortcuts: 1, 2, 3)
                    </div>
                  </div>
                </div>
              </div>

              {/* Mastery Self-Rating & Navigation Bar */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 w-full sm:w-auto justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={() => onUpdateMastery(currentCard.id, 'review')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      currentCard.mastery === 'review'
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Needs Review</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateMastery(currentCard.id, 'familiar')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      currentCard.mastery === 'familiar'
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    <span>Familiar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateMastery(currentCard.id, 'mastered')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      currentCard.mastery === 'mastered'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Mastered</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={currentIndex <= 0}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={currentIndex >= filteredCards.length - 1}
                    className="inline-flex items-center gap-1 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No flashcards match this filter yet.
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Switch back to All Cards or mark cards as you study.
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                Show All Cards
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: Deck Index & Add Custom Card */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Deck Index
            </h2>
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showCustomForm ? 'Close Form' : 'Add Card'}</span>
            </button>
          </div>

          {/* Interactive Filter Segmented Control */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`py-1.5 font-medium rounded-md transition-colors ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All ({studySet.flashcards.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('review')}
              className={`py-1.5 font-medium rounded-md transition-colors ${
                filter === 'review'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Review ({reviewCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('mastered')}
              className={`py-1.5 font-medium rounded-md transition-colors ${
                filter === 'mastered'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Mastered ({masteredCount})
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleAddCustomCard}
              className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-3"
            >
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Create Custom Flashcard
              </p>
              <input
                type="text"
                required
                value={customFront}
                onChange={(e) => setCustomFront(e.target.value)}
                placeholder="Front question or term"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <textarea
                rows={2}
                required
                value={customBack}
                onChange={(e) => setCustomBack(e.target.value)}
                placeholder="Back answer or explanation"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                value={customExample}
                onChange={(e) => setCustomExample(e.target.value)}
                placeholder="Example (optional)"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={customDifficulty}
                  onChange={(e) => setCustomDifficulty(e.target.value as DifficultyLevel)}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value="Foundational">Foundational</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                >
                  Save Card
                </button>
              </div>
            </form>
          )}

          {/* Scrollable Card List */}
          <div className="space-y-1.5 max-h-[440px] overflow-y-auto pr-1">
            {filteredCards.map((card, idx) => {
              const isSelected = currentCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectCard(card.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:border-slate-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p className="text-xs font-medium leading-snug flex-1 line-clamp-2">
                      {card.front}
                    </p>
                    {card.mastery === 'mastered' && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        aria-label="Mastered"
                      />
                    )}
                    {card.mastery === 'review' && (
                      <AlertCircle
                        className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                        aria-label="Needs Review"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
