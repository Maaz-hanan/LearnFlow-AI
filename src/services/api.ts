import type {
  DashboardAnalysis,
  Flashcard,
  MindMapNode,
  QuizQuestion,
  StudySet,
  UploadedStudyFile,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  let payload: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('The server returned an unexpected non-JSON response. Please try again.');
  }

  return payload as T;
}

export async function generateStudySetApi(params: {
  topic?: string;
  notes?: string;
  file?: UploadedStudyFile;
  cardCount?: number;
}): Promise<StudySet> {
  const raw = await postJson<Partial<StudySet>>('/api/study/generate', {
    topic: params.topic,
    notes: params.notes,
    file: params.file
      ? {
          name: params.file.name,
          mimeType: params.file.mimeType,
          data: params.file.data,
        }
      : undefined,
    cardCount: params.cardCount ?? 8,
  });

  if (!raw.id || !raw.topic || !Array.isArray(raw.flashcards) || !raw.mindMap) {
    throw new Error('Received an incomplete study set from the server. Please try again.');
  }

  return {
    id: raw.id,
    createdAt: raw.createdAt || new Date().toISOString(),
    topic: raw.topic,
    summary: raw.summary || '',
    subTopics: Array.isArray(raw.subTopics) ? raw.subTopics : [],
    flashcards: raw.flashcards,
    mindMap: raw.mindMap,
    quizScores: Array.isArray(raw.quizScores) ? raw.quizScores : [],
  };
}

export async function generateMoreFlashcardsApi(params: {
  topic: string;
  summary: string;
  existingFronts: string[];
  focusSubTopic?: string;
  count?: number;
}): Promise<Flashcard[]> {
  const data = await postJson<{ flashcards: Flashcard[] }>('/api/flashcards/more', params);
  return data.flashcards;
}

export async function expandMindMapNodeApi(params: {
  topic: string;
  nodeName: string;
  nodeSummary: string;
  existingChildren: string[];
  parentId: string;
}): Promise<MindMapNode[]> {
  const data = await postJson<{ children: MindMapNode[] }>('/api/mindmap/expand', params);
  return data.children;
}

export async function generateQuizApi(params: {
  topic: string;
  subTopics: string[];
  flashcardSummaries: string[];
  count: number;
}): Promise<QuizQuestion[]> {
  const data = await postJson<{ questions: QuizQuestion[] }>('/api/quiz/generate', params);
  return data.questions;
}

export async function generateDashboardAnalysisApi(params: {
  topic: string;
  masteredCount: number;
  reviewCount: number;
  totalCards: number;
  quizScores: Array<{ label: string; score: number; total: number }>;
  weakConcepts: string[];
}): Promise<DashboardAnalysis> {
  return postJson<DashboardAnalysis>('/api/dashboard/analysis', params);
}

export async function sendTutorChatApi(params: {
  history: Array<{ role: 'user' | 'model'; text: string }>;
  message: string;
  context?: {
    topic?: string;
    summary?: string;
    activeCardFront?: string;
    activeCardBack?: string;
  };
}): Promise<string> {
  const data = await postJson<{ reply: string }>('/api/tutor/chat', params);
  return data.reply;
}

export async function synthesizeSpeechApi(text: string): Promise<{ audioBase64: string; mimeType: string }> {
  return postJson<{ audioBase64: string; mimeType: string }>('/api/tts', { text });
}
