import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { generateDashboardAnalysisApi } from '../services/api';
import type { DashboardAnalysis, StudySet } from '../types';
import { countMindMapNodes } from './MindMapWorkspace';

interface ProgressDashboardProps {
  studySet: StudySet;
  isDark: boolean;
  onReviewCard: (cardId: string) => void;
  onStartQuiz: () => void;
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  studySet,
  isDark,
  onReviewCard,
  onStartQuiz,
}) => {
  const [analysis, setAnalysis] = useState<DashboardAnalysis | null>(null);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const masteredCards = useMemo(
    () => studySet.flashcards.filter((c) => c.mastery === 'mastered'),
    [studySet.flashcards]
  );
  const reviewCards = useMemo(
    () => studySet.flashcards.filter((c) => c.mastery === 'review'),
    [studySet.flashcards]
  );
  const totalMindMapNodes = useMemo(
    () => countMindMapNodes(studySet.mindMap),
    [studySet.mindMap]
  );

  const chartData = useMemo(
    () =>
      studySet.quizScores.map((q) => ({
        name: q.label,
        percent: Math.round((q.score / Math.max(1, q.total)) * 100),
      })),
    [studySet.quizScores]
  );

  const avgQuizScore = useMemo(() => {
    if (chartData.length === 0) return null;
    const sum = chartData.reduce((acc, item) => acc + item.percent, 0);
    return Math.round(sum / chartData.length);
  }, [chartData]);

  const fetchCoaching = useCallback(async () => {
    setIsLoadingAnalysis(true);
    setAnalysisError(null);
    try {
      const weakConcepts = [
        ...reviewCards.map((c) => c.subTopicTitle),
        ...studySet.quizScores.flatMap((q) => q.missedSubTopics),
      ];
      const result = await generateDashboardAnalysisApi({
        topic: studySet.topic,
        masteredCount: masteredCards.length,
        reviewCount: reviewCards.length,
        totalCards: studySet.flashcards.length,
        quizScores: studySet.quizScores.map((q) => ({
          label: q.label,
          score: q.score,
          total: q.total,
        })),
        weakConcepts: [...new Set(weakConcepts)],
      });
      setAnalysis(result);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to load AI study coaching right now.'
      );
    } finally {
      setIsLoadingAnalysis(false);
    }
  }, [studySet, masteredCards.length, reviewCards]);

  useEffect(() => {
    fetchCoaching();
  }, [studySet.id, studySet.quizScores.length, masteredCards.length, reviewCards.length, fetchCoaching]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Learning Analytics
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Progress: {studySet.topic}
          </h1>
        </div>
        <button
          type="button"
          onClick={onStartQuiz}
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
        >
          Take Practice Quiz
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cards Mastered</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {masteredCards.length}
            <span className="text-base font-normal text-slate-400 dark:text-slate-500">
              {' '}
              / {studySet.flashcards.length}
            </span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Average Quiz Score
          </p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mind Map Concepts
          </p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {totalMindMapNodes}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Quizzes Completed
          </p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {studySet.quizScores.length}
          </p>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Quiz Performance Chart */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Quiz Accuracy History
          </h2>
          {chartData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1E293B' : '#E2E8F0'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Accuracy']}
                    contentStyle={{
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      color: isDark ? '#F1F5F9' : '#0F172A',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="percent"
                    fill={isDark ? '#3B82F6' : '#2563EB'}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={56}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg p-6">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No quiz attempts yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Complete a quick check or comprehensive quiz to chart your accuracy over time.
              </p>
              <button
                type="button"
                onClick={onStartQuiz}
                className="mt-4 px-4 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors"
              >
                Take First Quiz
              </button>
            </div>
          )}
        </section>

        {/* AI Study Coach */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Study Coach
            </h2>
            <button
              type="button"
              onClick={fetchCoaching}
              disabled={isLoadingAnalysis}
              aria-label="Refresh AI study coaching"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingAnalysis ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          {isLoadingAnalysis ? (
            <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
              <span>Analyzing your study progress...</span>
            </div>
          ) : analysisError ? (
            <div className="p-4 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300">
              {analysisError}
            </div>
          ) : analysis ? (
            <div className="space-y-4 text-sm">
              <p className="font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                {analysis.headline}
              </p>

              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                  Strengths
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysis.strengths.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                  Focus Areas
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysis.focusAreas.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Recommended Next Step
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {analysis.nextStep}
                </p>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Mastery Breakdown Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Flagged for Review
            </h2>
            <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
              {reviewCards.length} cards
            </span>
          </div>
          {reviewCards.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {reviewCards.map((card) => (
                <li
                  key={card.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-1">
                    {card.front}
                  </p>
                  <button
                    type="button"
                    onClick={() => onReviewCard(card.id)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
                  >
                    Review
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No flashcards flagged for review. Mark challenging cards as &ldquo;Needs Review&rdquo;
              while studying.
            </p>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Mastered Concepts
            </h2>
            <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400">
              {masteredCards.length} cards
            </span>
          </div>
          {masteredCards.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {masteredCards.map((card) => (
                <li key={card.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-1">
                    {card.front}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mark flashcards as &ldquo;Mastered&rdquo; as you build confidence in each concept.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
