import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { generateQuizApi } from '../services/api';
import type { QuizQuestion, QuizScore, StudySet } from '../types';

interface QuizWorkspaceProps {
  studySet: StudySet;
  onQuizCompleted: (score: QuizScore) => void;
  onGoToProgress: () => void;
}

export const QuizWorkspace: React.FC<QuizWorkspaceProps> = ({
  studySet,
  onQuizCompleted,
  onGoToProgress,
}) => {
  const [phase, setPhase] = useState<'setup' | 'loading' | 'active' | 'results'>('setup');
  const [quizLabel, setQuizLabel] = useState('Quick Check');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const startQuiz = async (count: number, label: string) => {
    setPhase('loading');
    setQuizLabel(label);
    setError(null);
    try {
      const generated = await generateQuizApi({
        topic: studySet.topic,
        subTopics: studySet.subTopics.map((s) => s.title),
        flashcardSummaries: studySet.flashcards.map((f) => `${f.front} -> ${f.keyTakeaway}`),
        count,
      });
      setQuestions(generated);
      setAnswers(new Array(generated.length).fill(''));
      setCurrentIndex(0);
      setPhase('active');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz questions.');
      setPhase('setup');
    }
  };

  const handleSelectOption = (option: string) => {
    if (answers[currentIndex]) return;
    const next = [...answers];
    next[currentIndex] = option;
    setAnswers(next);
  };

  const handleAdvance = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    let correctCount = 0;
    const missedSubTopics: string[] = [];
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctAnswer) {
        correctCount += 1;
      } else if (q.subTopic) {
        missedSubTopics.push(q.subTopic);
      }
    });

    const record: QuizScore = {
      id: `quiz-${Date.now()}`,
      label: `${quizLabel} #${studySet.quizScores.length + 1}`,
      score: correctCount,
      total: questions.length,
      completedAt: new Date().toISOString(),
      missedSubTopics: [...new Set(missedSubTopics)],
    };
    onQuizCompleted(record);
    setPhase('results');
  };

  if (phase === 'loading') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 dark:text-blue-400 mx-auto" aria-hidden="true" />
        <p className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          Preparing your {quizLabel.toLowerCase()} for {studySet.topic}...
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Building conceptual questions and detailed explanations from your study kit.
        </p>
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Knowledge Assessment
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Practice Quiz: {studySet.topic}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            Test your recall with AI-generated multiple-choice questions grounded in your study
            deck. Every answer includes an explanation.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 px-4 py-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-blue-700 dark:text-blue-400 font-semibold">
                4 Questions · ~2 min
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                Quick Concept Check
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                A fast checkpoint covering core definitions and key relationships across your
                flashcards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startQuiz(4, 'Quick Check')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <span>Start Quick Check</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                8 Questions · ~5 min
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                Comprehensive Review
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                A deeper exam-style assessment testing applied scenarios, distinctions, and full
                topic synthesis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startQuiz(8, 'Full Review')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <span>Start Full Review</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const score = questions.reduce(
      (sum, q, idx) => sum + (answers[idx] === q.correctAnswer ? 1 : 0),
      0
    );
    const percent = Math.round((score / Math.max(1, questions.length)) * 100);
    const missed = questions.filter((q, idx) => answers[idx] !== q.correctAnswer);

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {quizLabel} Completed · {studySet.topic}
          </p>
          <p className="mt-3 text-5xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {score} / {questions.length}
          </p>
          <p className="mt-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
            {percent}% Accuracy
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Take Another Quiz</span>
            </button>
            <button
              type="button"
              onClick={onGoToProgress}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>View Progress Dashboard</span>
            </button>
          </div>
        </div>

        {missed.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Questions to Review ({missed.length})
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {missed.map((q) => (
                <div key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{q.subTopic}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {q.question}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Correct Answer: {q.correctAnswer}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {q.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const selected = answers[currentIndex];
  const hasAnswered = Boolean(selected);
  const progressPct = ((currentIndex + 1) / Math.max(1, questions.length)) * 100;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {quizLabel} · {currentQuestion.subTopic}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              Question {currentIndex + 1} of {questions.length}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
          {currentQuestion.question}
        </h2>

        <div className="space-y-3">
          {currentQuestion.options.map((option, idx) => {
            const isSelected = selected === option;
            const isCorrect = option === currentQuestion.correctAnswer;

            let style =
              'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600';
            if (hasAnswered) {
              if (isCorrect) {
                style =
                  'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-600 text-emerald-950 dark:text-emerald-200 font-semibold';
              } else if (isSelected && !isCorrect) {
                style =
                  'bg-red-50 dark:bg-red-950/50 border-red-400 dark:border-red-700 text-red-900 dark:text-red-200';
              } else {
                style =
                  'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={hasAnswered}
                onClick={() => handleSelectOption(option)}
                className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-3 ${style}`}
              >
                <span className="leading-snug">{option}</span>
                {hasAnswered && isCorrect && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Correct
                  </span>
                )}
                {hasAnswered && isSelected && !isCorrect && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 shrink-0">
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    Incorrect
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasAnswered && (
          <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Explanation</p>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentQuestion.explanation}
            </p>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={!hasAnswered}
            onClick={handleAdvance}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <span>
              {currentIndex < questions.length - 1 ? 'Next Question' : 'Finish & See Results'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
