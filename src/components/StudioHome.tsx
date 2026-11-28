import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { generateStudySetApi } from '../services/api';
import type { StudySet, UploadedStudyFile } from '../types';

interface StudioHomeProps {
  onStudySetGenerated: (studySet: StudySet) => void;
  recentSets: StudySet[];
  onOpenRecentSet: (studySet: StudySet) => void;
  onDeleteRecentSet: (id: string) => void;
}

const SAMPLE_PROMPTS = [
  {
    title: 'Photosynthesis & The Calvin Cycle',
    notes:
      'Focus on light-dependent reactions in the thylakoid membrane, ATP/NADPH generation, Rubisco carbon fixation in the stroma, and factors affecting photosynthetic rate.',
  },
  {
    title: 'Neural Networks & Backpropagation',
    notes:
      'Cover perceptrons, activation functions (ReLU, sigmoid), forward pass, loss functions, chain rule gradients, and gradient descent weight updates.',
  },
  {
    title: 'Monetary Policy & Central Banking',
    notes:
      'Explain open market operations, interest rate transmission, inflation targeting, quantitative easing, and trade-offs between employment and price stability.',
  },
];

const CARD_COUNT_OPTIONS = [6, 8, 12];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const StudioHome: React.FC<StudioHomeProps> = ({
  onStudySetGenerated,
  recentSets,
  onOpenRecentSet,
  onDeleteRecentSet,
}) => {
  const [inputMode, setInputMode] = useState<'text' | 'file'>('text');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [cardCount, setCardCount] = useState<number>(8);
  const [file, setFile] = useState<UploadedStudyFile | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewFlipped, setPreviewFlipped] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const processSelectedFile = useCallback((selected: File) => {
    const maxBytes = 14 * 1024 * 1024;
    if (selected.size > maxBytes) {
      setError('File is too large. Please upload a file under 14 MB.');
      return;
    }

    const lower = selected.name.toLowerCase();
    const validExtensions = ['.pdf', '.txt', '.md', '.docx', '.pptx', '.png', '.jpg', '.jpeg', '.webp'];
    const hasValidExt = validExtensions.some((ext) => lower.endsWith(ext));
    if (!hasValidExt && !selected.type.startsWith('text/') && !selected.type.startsWith('image/')) {
      setError('Unsupported format. Upload a PDF, DOCX, PPTX, TXT, Markdown, or image of notes.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setFile({
        name: selected.name,
        mimeType: selected.type || 'application/octet-stream',
        size: selected.size,
        data: dataUrl,
      });
      setError(null);
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try another file.');
    };
    reader.readAsDataURL(selected);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      processSelectedFile(selected);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setInputMode('file');
      processSelectedFile(dropped);
    }
  };

  const handleClearFile = () => {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTopic = topic.trim();
    const trimmedNotes = notes.trim();

    if (inputMode === 'text' && !trimmedTopic && !trimmedNotes) {
      setError('Enter a topic or paste your study notes to generate your kit.');
      return;
    }
    if (inputMode === 'file' && !file) {
      setError('Upload a study file first, or switch to Topic or Notes.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const studySet = await generateStudySetApi({
        topic: trimmedTopic || undefined,
        notes: trimmedNotes || undefined,
        file: inputMode === 'file' ? file ?? undefined : undefined,
        cardCount,
      });
      onStudySetGenerated(studySet);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate study materials right now. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        {/* Left Column: Primary Focal Anchor — Study Input Studio */}
        <section className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400 mb-3">
              Active Recall &amp; Visual Mapping Studio
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] max-w-2xl">
              Turn any study material into flashcards and mind maps.
            </h1>
            <p className="mt-4 text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Enter a topic, paste your lecture notes, or upload a PDF, slide deck, or photo of
              handwritten notes. LearnFlow AI builds structured flashcards, an interactive mind map,
              and practice quizzes in seconds.
            </p>

            {/* Primary Input Card */}
            <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7">
              {/* Segmented Input Mode Control */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                <div
                  role="tablist"
                  aria-label="Study material input mode"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'text'}
                    onClick={() => {
                      setInputMode('text');
                      setError(null);
                    }}
                    className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap ${
                      inputMode === 'text'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Topic or Notes
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'file'}
                    onClick={() => {
                      setInputMode('file');
                      setError(null);
                    }}
                    className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap ${
                      inputMode === 'file'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Upload Material
                  </button>
                </div>

                {/* Deck Size Selector */}
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-medium">Flashcards:</span>
                  <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                    {CARD_COUNT_OPTIONS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setCardCount(count)}
                        className={`px-2.5 py-1 font-mono tabular-nums text-xs font-medium rounded transition-colors ${
                          cardCount === count
                            ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                {inputMode === 'text' ? (
                  <>
                    <div>
                      <label
                        htmlFor="study-topic"
                        className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        Topic or Chapter Title
                      </label>
                      <input
                        id="study-topic"
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        disabled={isLoading}
                        placeholder="e.g., Cellular Respiration, Constitutional Law, Linear Algebra"
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-sm focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="study-notes"
                          className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                        >
                          Study Content or Lecture Notes
                        </label>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Optional if topic is entered
                        </span>
                      </div>
                      <textarea
                        id="study-notes"
                        rows={5}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        disabled={isLoading}
                        placeholder="Paste paragraphs, textbook definitions, bullet outlines, or key concepts you want turned into flashcards and a mind map..."
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-sm leading-relaxed focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors resize-y"
                      />
                    </div>

                    {/* Quick Sample Topics */}
                    <div className="pt-1">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Try a sample study topic:
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        {SAMPLE_PROMPTS.map((sample) => (
                          <button
                            key={sample.title}
                            type="button"
                            disabled={isLoading}
                            onClick={() => {
                              setTopic(sample.title);
                              setNotes(sample.notes);
                              setError(null);
                            }}
                            className="text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:underline font-medium transition-colors text-left"
                          >
                            {sample.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`relative rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                        isDragging
                          ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        id="study-file-upload"
                        type="file"
                        accept=".pdf,.txt,.md,.docx,.pptx,.png,.jpg,.jpeg,.webp"
                        onChange={handleFileChange}
                        disabled={isLoading}
                        className="sr-only"
                      />
                      <Upload
                        className="w-8 h-8 text-slate-500 dark:text-slate-400 mx-auto mb-3"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Drop your study material here, or{' '}
                        <label
                          htmlFor="study-file-upload"
                          className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline cursor-pointer"
                        >
                          browse files
                        </label>
                      </p>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Supports PDF, DOCX, PPTX, TXT, Markdown, and note photos (PNG, JPG) up to
                        14 MB
                      </p>
                    </div>

                    {file && (
                      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText
                            className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {file.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearFile}
                          disabled={isLoading}
                          aria-label="Remove uploaded file"
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="file-focus-topic"
                        className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        Optional Focus Instruction
                      </label>
                      <input
                        id="file-focus-topic"
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        disabled={isLoading}
                        placeholder="e.g., Focus on exam definitions and key dates"
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-sm focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                      />
                    </div>
                  </>
                )}

                {error && (
                  <div
                    role="alert"
                    className="px-4 py-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-sm text-red-700 dark:text-red-300"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-sm rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Generating Flashcards &amp; Mind Map...</span>
                    </>
                  ) : (
                    <>
                      <span>Generate Flashcards &amp; Mind Map</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Right Column: Interactive Output Preview + Saved Study Sets */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          {/* Interactive Output Preview Panel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                What You Receive
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Interactive Preview
              </span>
            </div>

            {/* Interactive Miniature Flip Card Preview */}
            <button
              type="button"
              onClick={() => setPreviewFlipped((prev) => !prev)}
              className="w-full text-left p-5 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-medium text-blue-700 dark:text-blue-400">
                  {previewFlipped ? 'Answer & Key Takeaway' : 'Sample Flashcard · Click to Flip'}
                </span>
                <span className="font-mono tabular-nums">01 / 08</span>
              </div>
              {previewFlipped ? (
                <div className="space-y-2">
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    Spaced active recall strengthens memory retrieval pathways by forcing your brain
                    to reconstruct answers before forgetting occurs.
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Takeaway: Testing yourself beats passive re-reading by up to 2x retention.
                  </p>
                </div>
              ) : (
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  Why does active recall with flashcards outperform highlighting and passive
                  re-reading?
                </p>
              )}
            </button>

            {/* Clean Vector Mind Map Diagram Preview */}
            <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Visual Mind Map Hierarchy
                </span>
                <span>Zoom · Pan · Expand</span>
              </div>
              <svg
                viewBox="0 0 360 132"
                className="w-full h-auto"
                role="img"
                aria-label="Example hierarchical mind map diagram"
              >
                <path
                  d="M112 66 C 148 66, 148 24, 184 24"
                  fill="none"
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="1.5"
                />
                <path
                  d="M112 66 C 148 66, 148 66, 184 66"
                  fill="none"
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="1.5"
                />
                <path
                  d="M112 66 C 148 66, 148 108, 184 108"
                  fill="none"
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="1.5"
                />
                <rect x="8" y="48" width="104" height="36" rx="8" fill="#1D4ED8" />
                <text
                  x="60"
                  y="70"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="600"
                >
                  Core Topic
                </text>

                <rect
                  x="184"
                  y="10"
                  width="168"
                  height="28"
                  rx="6"
                  className="fill-white dark:fill-slate-900"
                  stroke="#2563EB"
                  strokeWidth="1.25"
                />
                <text
                  x="196"
                  y="28"
                  className="fill-slate-900 dark:fill-slate-100"
                  fontSize="10.5"
                  fontWeight="500"
                >
                  1. Key Principles &amp; Models
                </text>

                <rect
                  x="184"
                  y="52"
                  width="168"
                  height="28"
                  rx="6"
                  className="fill-white dark:fill-slate-900"
                  stroke="#059669"
                  strokeWidth="1.25"
                />
                <text
                  x="196"
                  y="70"
                  className="fill-slate-900 dark:fill-slate-100"
                  fontSize="10.5"
                  fontWeight="500"
                >
                  2. Cause &amp; Effect Links
                </text>

                <rect
                  x="184"
                  y="94"
                  width="168"
                  height="28"
                  rx="6"
                  className="fill-white dark:fill-slate-900"
                  stroke="#D97706"
                  strokeWidth="1.25"
                />
                <text
                  x="196"
                  y="112"
                  className="fill-slate-900 dark:fill-slate-100"
                  fontSize="10.5"
                  fontWeight="500"
                >
                  3. Real-World Applications
                </text>
              </svg>
            </div>

            {/* Quiet Capability Summary */}
            <div className="grid grid-cols-3 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Flashcards</span>
                </div>
                <p className="leading-relaxed">3D flip, mastery rating, and AI voice playback.</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <GitBranch
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Mind Maps</span>
                </div>
                <p className="leading-relaxed">Interactive tree with AI branch expansion.</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <BookOpen
                    className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>Quizzes</span>
                </div>
                <p className="leading-relaxed">Instant grading, explanations, and coaching.</p>
              </div>
            </div>
          </div>

          {/* Saved Recent Study Sets */}
          {recentSets.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Study Sets
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {recentSets.length} saved
                </span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentSets.map((set) => {
                  const mastered = set.flashcards.filter((c) => c.mastery === 'mastered').length;
                  return (
                    <li
                      key={set.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenRecentSet(set)}
                        className="text-left min-w-0 flex-1 group"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate transition-colors">
                          {set.topic}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          {set.flashcards.length} cards · {mastered} mastered
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecentSet(set.id)}
                        aria-label={`Delete ${set.topic}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
