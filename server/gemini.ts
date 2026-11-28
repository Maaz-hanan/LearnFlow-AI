import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ParsedStudyInput } from './fileParser.ts';

const PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Check your AI Studio Secrets configuration.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientHighDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    /"code"\s*:\s*(503|429|500)/.test(msg) ||
    /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|temporarily/i.test(msg)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callTextModelWithRetry<T>(operation: (model: string) => Promise<T>): Promise<T> {
  const plan: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_TEXT_MODEL, delayMs: 0 },
    { model: PRIMARY_TEXT_MODEL, delayMs: 800 },
    { model: FALLBACK_TEXT_MODEL, delayMs: 400 },
    { model: FALLBACK_TEXT_MODEL, delayMs: 1200 },
  ];

  let lastError: unknown;
  for (const step of plan) {
    if (step.delayMs > 0) {
      await sleep(step.delayMs);
    }
    try {
      return await operation(step.model);
    } catch (err) {
      lastError = err;
      if (!isTransientHighDemandError(err)) {
        throw err;
      }
      console.warn(
        `Transient Gemini error on ${step.model}, retrying next step:`,
        err instanceof Error ? err.message : err
      );
    }
  }
  throw lastError;
}

function parseJsonSafe<T>(rawText: string | undefined, fallbackMessage: string): T {
  if (!rawText) {
    throw new Error(fallbackMessage);
  }
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(withoutFences) as T;
}

const mindMapLeafSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Concise concept label (2-6 words).' },
    summary: { type: Type.STRING, description: 'Clear 1-sentence explanation of this concept.' },
  },
  required: ['name', 'summary'],
};

const mindMapBranchSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Sub-branch concept label (2-6 words).' },
    summary: { type: Type.STRING, description: 'Clear 1-sentence explanation.' },
    children: {
      type: Type.ARRAY,
      items: mindMapLeafSchema,
      description: '2 to 4 concrete leaf concepts under this sub-branch.',
    },
  },
  required: ['name', 'summary', 'children'],
};

const mindMapRootSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Central topic node label (2-6 words).' },
    summary: { type: Type.STRING, description: '1-2 sentence overview of the root concept.' },
    children: {
      type: Type.ARRAY,
      items: mindMapBranchSchema,
      description: '4 to 6 primary conceptual branches radiating from the central topic.',
    },
  },
  required: ['name', 'summary', 'children'],
};

const flashcardItemSchema = {
  type: Type.OBJECT,
  properties: {
    subTopicTitle: {
      type: Type.STRING,
      description: 'Must match one of the subTopics titles.',
    },
    front: {
      type: Type.STRING,
      description: 'Focused active-recall question or prompt on the front of the flashcard.',
    },
    back: {
      type: Type.STRING,
      description: 'Clear, accurate, student-friendly explanation answering the front prompt (2-4 sentences).',
    },
    keyTakeaway: {
      type: Type.STRING,
      description: 'One concise memorable takeaway sentence.',
    },
    example: {
      type: Type.STRING,
      description: 'A concrete real-world example, formula application, or analogy.',
    },
    difficulty: {
      type: Type.STRING,
      enum: ['Foundational', 'Intermediate', 'Advanced'],
    },
  },
  required: ['subTopicTitle', 'front', 'back', 'keyTakeaway', 'example', 'difficulty'],
};

const studySetSchema = {
  type: Type.OBJECT,
  properties: {
    topic: {
      type: Type.STRING,
      description: 'Clean, concise title for this study set (3-8 words).',
    },
    summary: {
      type: Type.STRING,
      description: 'A crisp 2-3 sentence executive summary of what the student will master.',
    },
    subTopics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ['title', 'description'],
      },
      description: '4 to 6 ordered learning modules progressing from fundamentals to synthesis.',
    },
    flashcards: {
      type: Type.ARRAY,
      items: flashcardItemSchema,
      description: 'High-yield active-recall flashcards covering all key ideas in the material.',
    },
    mindMap: mindMapRootSchema,
  },
  required: ['topic', 'summary', 'subTopics', 'flashcards', 'mindMap'],
};

interface RawMindMapNode {
  name: string;
  summary: string;
  children?: RawMindMapNode[];
}

function attachIdsToMindMap(node: RawMindMapNode, prefix = 'node'): {
  id: string;
  name: string;
  summary: string;
  children: Array<ReturnType<typeof attachIdsToMindMap>>;
} {
  return {
    id: prefix,
    name: node.name,
    summary: node.summary,
    children: (node.children ?? []).map((child, index) =>
      attachIdsToMindMap(child, `${prefix}-${index + 1}`)
    ),
  };
}

export async function generateStudySet(params: {
  topic?: string;
  notes?: string;
  parsedFile?: ParsedStudyInput;
  cardCount: number;
}) {
  const ai = getClient();
  const clampedCount = Math.min(14, Math.max(4, params.cardCount || 8));

  const instructionText = `You are LearnFlow AI, an expert curriculum designer and cognitive learning coach.
Analyze the student's provided topic, study notes, or uploaded study document and build a complete, accurate study kit:
1. Create a clear study set title ("topic") and a concise 2-3 sentence "summary".
2. Organize the material into 4 to 6 logical, progressive "subTopics".
3. Generate exactly ${clampedCount} high-yield active-recall "flashcards" distributed across the subTopics. Every flashcard must test real understanding (why/how/distinction/application), not trivia. Keep explanations crystal-clear, jargon-explained, and concise.
4. Build a rich, well-structured 3-level hierarchical "mindMap" (root -> 4-6 primary branches -> 2-4 specific leaf concepts each) so the student can visually grasp how every concept connects.
Ground everything strictly in the provided material when notes or a file are supplied. Return valid JSON matching the schema.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (params.parsedFile?.kind === 'inlineData') {
    parts.push({
      inlineData: {
        mimeType: params.parsedFile.mimeType,
        data: params.parsedFile.base64,
      },
    });
    parts.push({
      text: `${instructionText}\n\nUploaded file name: ${params.parsedFile.name}${
        params.topic ? `\nStudent focus/title hint: ${params.topic}` : ''
      }${params.notes ? `\nAdditional student notes:\n${params.notes}` : ''}`,
    });
  } else {
    const textBlocks: string[] = [instructionText];
    if (params.topic) {
      textBlocks.push(`Topic requested by student:\n${params.topic}`);
    }
    if (params.notes) {
      textBlocks.push(`Study notes provided by student:\n${params.notes}`);
    }
    if (params.parsedFile?.kind === 'text') {
      textBlocks.push(
        `Uploaded study material (${params.parsedFile.name}):\n${params.parsedFile.text}`
      );
    }
    parts.push({ text: textBlocks.join('\n\n') });
  }

  const response = await callTextModelWithRetry((model) =>
    ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: studySetSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const raw = parseJsonSafe<{
    topic: string;
    summary: string;
    subTopics: Array<{ title: string; description: string }>;
    flashcards: Array<{
      subTopicTitle: string;
      front: string;
      back: string;
      keyTakeaway: string;
      example: string;
      difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
    }>;
    mindMap: RawMindMapNode;
  }>(response.text, 'Failed to parse generated study set.');

  const now = Date.now();
  const safeTopic = raw.topic?.trim() || params.topic?.trim() || 'Study Set';
  const safeSummary = raw.summary?.trim() || '';
  const safeSubTopics = Array.isArray(raw.subTopics) ? raw.subTopics : [];
  const safeFlashcards = Array.isArray(raw.flashcards) ? raw.flashcards : [];
  const safeMindMap: RawMindMapNode =
    raw.mindMap && typeof raw.mindMap.name === 'string'
      ? raw.mindMap
      : { name: safeTopic, summary: safeSummary, children: [] };

  return {
    id: `set-${now}`,
    createdAt: new Date(now).toISOString(),
    topic: safeTopic,
    summary: safeSummary,
    subTopics: safeSubTopics.map((st, idx) => ({
      id: `sub-${idx + 1}`,
      title: st.title,
      description: st.description,
    })),
    flashcards: safeFlashcards.map((fc, idx) => ({
      id: `card-${now}-${idx + 1}`,
      ...fc,
      mastery: 'unseen' as const,
    })),
    mindMap: attachIdsToMindMap(safeMindMap, 'root'),
  };
}

export async function generateMoreFlashcards(params: {
  topic: string;
  summary: string;
  existingFronts: string[];
  focusSubTopic?: string;
  count?: number;
}) {
  const ai = getClient();
  const count = Math.min(8, Math.max(2, params.count || 4));

  const prompt = `You are LearnFlow AI. Generate ${count} NEW, non-duplicate active-recall flashcards for the study topic "${params.topic}".
Topic overview: ${params.summary}
${params.focusSubTopic ? `Focus specifically on this sub-topic / concept: "${params.focusSubTopic}"` : ''}
Do NOT repeat or closely rephrase any of these existing flashcard questions:
${params.existingFronts.map((f, i) => `${i + 1}. ${f}`).join('\n')}

Return a JSON array of ${count} flashcards matching the schema.`;

  const response = await callTextModelWithRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: flashcardItemSchema,
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const items = parseJsonSafe<
    Array<{
      subTopicTitle: string;
      front: string;
      back: string;
      keyTakeaway: string;
      example: string;
      difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
    }>
  >(response.text, 'Failed to parse additional flashcards.');

  const now = Date.now();
  return items.map((fc, idx) => ({
    id: `card-${now}-${idx + 1}`,
    ...fc,
    subTopicTitle: params.focusSubTopic || fc.subTopicTitle,
    mastery: 'unseen' as const,
  }));
}

export async function expandMindMapNode(params: {
  topic: string;
  nodeName: string;
  nodeSummary: string;
  existingChildren: string[];
  parentId: string;
}) {
  const ai = getClient();

  const prompt = `You are LearnFlow AI expanding a visual study mind map for "${params.topic}".
Selected node: "${params.nodeName}"
Node summary: ${params.nodeSummary}
Existing child nodes (do not duplicate these): ${params.existingChildren.join(', ') || 'None'}

Generate 3 concise, high-value child sub-concepts that deepen a student's understanding of "${params.nodeName}".`;

  const response = await callTextModelWithRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: mindMapLeafSchema,
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const children = parseJsonSafe<Array<{ name: string; summary: string }>>(
    response.text,
    'Failed to parse mind map expansion.'
  );

  const stamp = Date.now();
  return children.map((child, idx) => ({
    id: `${params.parentId}-exp-${stamp}-${idx + 1}`,
    name: child.name,
    summary: child.summary,
    children: [],
  }));
}

export async function generateQuiz(params: {
  topic: string;
  subTopics: string[];
  flashcardSummaries: string[];
  count: number;
}) {
  const ai = getClient();
  const count = Math.min(10, Math.max(3, params.count || 5));

  const prompt = `You are LearnFlow AI. Create a ${count}-question multiple-choice quiz to test comprehension of "${params.topic}".
Sub-topics covered: ${params.subTopics.join(', ')}
Key concepts from the student's flashcards:
${params.flashcardSummaries.slice(0, 15).join('\n')}

Rules:
- Each question must have exactly 4 distinct options.
- "correctAnswer" must match one of the 4 strings in "options" verbatim.
- Include a clear 1-2 sentence "explanation" explaining why the correct answer is right.
- Mix conceptual understanding and applied scenario questions.`;

  const response = await callTextModelWithRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING },
              subTopic: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctAnswer', 'explanation', 'subTopic'],
          },
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const questions = parseJsonSafe<
    Array<{
      question: string;
      options: string[];
      correctAnswer: string;
      explanation: string;
      subTopic: string;
    }>
  >(response.text, 'Failed to parse quiz questions.');

  return questions.map((q, idx) => ({
    id: `q-${Date.now()}-${idx + 1}`,
    ...q,
  }));
}

export async function generateDashboardAnalysis(params: {
  topic: string;
  masteredCount: number;
  reviewCount: number;
  totalCards: number;
  quizScores: Array<{ label: string; score: number; total: number }>;
  weakConcepts: string[];
}) {
  const ai = getClient();

  const prompt = `You are LearnFlow AI, a supportive, precise academic study coach.
Review this student's study metrics for "${params.topic}":
- Flashcards mastered: ${params.masteredCount} of ${params.totalCards}
- Flashcards flagged for review: ${params.reviewCount}
- Quiz history: ${
    params.quizScores.length > 0
      ? params.quizScores.map((q) => `${q.label}: ${q.score}/${q.total}`).join('; ')
      : 'No quizzes taken yet'
  }
- Concepts needing review: ${params.weakConcepts.length > 0 ? params.weakConcepts.join(', ') : 'None flagged yet'}

Return structured study guidance with:
- headline: concise encouraging 1-sentence assessment
- strengths: 2 brief bullet points
- focusAreas: 2 brief actionable bullet points
- nextStep: 1 concrete next study action (1 sentence)`;

  const response = await callTextModelWithRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextStep: { type: Type.STRING },
          },
          required: ['headline', 'strengths', 'focusAreas', 'nextStep'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  return parseJsonSafe<{
    headline: string;
    strengths: string[];
    focusAreas: string[];
    nextStep: string;
  }>(response.text, 'Failed to generate coaching analysis.');
}

export async function sendTutorChatMessage(params: {
  history: Array<{ role: 'user' | 'model'; text: string }>;
  message: string;
  context?: {
    topic?: string;
    summary?: string;
    activeCardFront?: string;
    activeCardBack?: string;
  };
}) {
  const ai = getClient();

  const contextLines: string[] = [
    'You are the LearnFlow AI Tutor: clear, patient, concise, and Socratic when helpful.',
    'Keep answers well-structured and easy to scan (short paragraphs or plain bullets, under 180 words unless the student asks for a deep dive).',
  ];

  if (params.context?.topic) {
    contextLines.push(`Active Study Topic: ${params.context.topic}`);
  }
  if (params.context?.summary) {
    contextLines.push(`Topic Overview: ${params.context.summary}`);
  }
  if (params.context?.activeCardFront) {
    contextLines.push(
      `Flashcard currently on screen — Question: "${params.context.activeCardFront}" | Answer: "${params.context.activeCardBack ?? ''}"`
    );
  }

  const response = await callTextModelWithRetry((model) => {
    const chat = ai.chats.create({
      model,
      history: params.history.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      config: {
        systemInstruction: contextLines.join('\n'),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    return chat.sendMessage({ message: params.message });
  });
  return response.text?.trim() || 'I could not generate a response right now. Please try asking again.';
}

export async function synthesizeSpeech(text: string): Promise<{ audioBase64: string; mimeType: string }> {
  const ai = getClient();
  const clipped = text.trim().slice(0, 1400);

  const response = await ai.models.generateContent({
    model: TTS_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: clipped,
            speechMetadata: {
              style: 'Clear, warm, articulate educator reading study notes',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Speech synthesis did not return audio data.');
  }

  return { audioBase64: base64Audio, mimeType: 'audio/wav' };
}
