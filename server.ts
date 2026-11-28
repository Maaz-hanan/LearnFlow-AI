import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { parseUploadedStudyFile, type UploadedFilePayload } from './server/fileParser.ts';
import {
  expandMindMapNode,
  generateDashboardAnalysis,
  generateMoreFlashcards,
  generateQuiz,
  generateStudySet,
  sendTutorChatMessage,
  synthesizeSpeech,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function extractErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'An unexpected server error occurred.';
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      const code = typeof parsed.error.code === 'number' ? parsed.error.code : 500;
      if (code === 503 || parsed.error.status === 'UNAVAILABLE') {
        return {
          status: 503,
          message:
            'The AI service is temporarily experiencing high demand. Please wait a few seconds and try again.',
        };
      }
      return { status: code >= 400 && code < 600 ? code : 500, message: parsed.error.message };
    }
  } catch {
    // Not a JSON-encoded error string
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message:
        'The AI service is temporarily experiencing high demand. Please wait a few seconds and try again.',
    };
  }
  return { status: 500, message: raw };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/study/generate', async (req, res) => {
    try {
      const { topic, notes, file, cardCount } = req.body as {
        topic?: string;
        notes?: string;
        file?: UploadedFilePayload;
        cardCount?: number;
      };

      const cleanTopic = topic?.trim() || '';
      const cleanNotes = notes?.trim() || '';

      if (!cleanTopic && !cleanNotes && !file) {
        res.status(400).json({ error: 'Please enter a topic, paste study notes, or upload a file.' });
        return;
      }

      const parsedFile = file ? parseUploadedStudyFile(file) : undefined;
      const studySet = await generateStudySet({
        topic: cleanTopic || undefined,
        notes: cleanNotes || undefined,
        parsedFile,
        cardCount: typeof cardCount === 'number' ? cardCount : 8,
      });

      res.json(studySet);
    } catch (err) {
      console.error('Error in /api/study/generate:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/flashcards/more', async (req, res) => {
    try {
      const { topic, summary, existingFronts, focusSubTopic, count } = req.body as {
        topic: string;
        summary: string;
        existingFronts: string[];
        focusSubTopic?: string;
        count?: number;
      };
      if (!topic) {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }
      const cards = await generateMoreFlashcards({
        topic,
        summary: summary || '',
        existingFronts: Array.isArray(existingFronts) ? existingFronts : [],
        focusSubTopic,
        count,
      });
      res.json({ flashcards: cards });
    } catch (err) {
      console.error('Error in /api/flashcards/more:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/mindmap/expand', async (req, res) => {
    try {
      const { topic, nodeName, nodeSummary, existingChildren, parentId } = req.body as {
        topic: string;
        nodeName: string;
        nodeSummary: string;
        existingChildren: string[];
        parentId: string;
      };
      if (!topic || !nodeName || !parentId) {
        res.status(400).json({ error: 'Topic, nodeName, and parentId are required.' });
        return;
      }
      const children = await expandMindMapNode({
        topic,
        nodeName,
        nodeSummary: nodeSummary || '',
        existingChildren: Array.isArray(existingChildren) ? existingChildren : [],
        parentId,
      });
      res.json({ children });
    } catch (err) {
      console.error('Error in /api/mindmap/expand:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/quiz/generate', async (req, res) => {
    try {
      const { topic, subTopics, flashcardSummaries, count } = req.body as {
        topic: string;
        subTopics: string[];
        flashcardSummaries: string[];
        count?: number;
      };
      if (!topic) {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }
      const questions = await generateQuiz({
        topic,
        subTopics: Array.isArray(subTopics) ? subTopics : [],
        flashcardSummaries: Array.isArray(flashcardSummaries) ? flashcardSummaries : [],
        count: typeof count === 'number' ? count : 5,
      });
      res.json({ questions });
    } catch (err) {
      console.error('Error in /api/quiz/generate:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/dashboard/analysis', async (req, res) => {
    try {
      const { topic, masteredCount, reviewCount, totalCards, quizScores, weakConcepts } = req.body as {
        topic: string;
        masteredCount: number;
        reviewCount: number;
        totalCards: number;
        quizScores: Array<{ label: string; score: number; total: number }>;
        weakConcepts: string[];
      };
      if (!topic) {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }
      const analysis = await generateDashboardAnalysis({
        topic,
        masteredCount: masteredCount || 0,
        reviewCount: reviewCount || 0,
        totalCards: totalCards || 0,
        quizScores: Array.isArray(quizScores) ? quizScores : [],
        weakConcepts: Array.isArray(weakConcepts) ? weakConcepts : [],
      });
      res.json(analysis);
    } catch (err) {
      console.error('Error in /api/dashboard/analysis:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tutor/chat', async (req, res) => {
    try {
      const { history, message, context } = req.body as {
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        message: string;
        context?: {
          topic?: string;
          summary?: string;
          activeCardFront?: string;
          activeCardBack?: string;
        };
      };
      if (!message?.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }
      const reply = await sendTutorChatMessage({
        history: Array.isArray(history) ? history : [],
        message: message.trim(),
        context,
      });
      res.json({ reply });
    } catch (err) {
      console.error('Error in /api/tutor/chat:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      if (!text?.trim()) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }
      const audio = await synthesizeSpeech(text);
      res.json(audio);
    } catch (err) {
      console.error('Error in /api/tts:', err);
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnFlow AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
