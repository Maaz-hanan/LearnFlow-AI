export type AppTab = 'studio' | 'flashcards' | 'mindmap' | 'quiz' | 'progress';

export type MasteryLevel = 'unseen' | 'review' | 'familiar' | 'mastered';

export type DifficultyLevel = 'Foundational' | 'Intermediate' | 'Advanced';

export interface SubTopic {
  id: string;
  title: string;
  description: string;
}

export interface Flashcard {
  id: string;
  subTopicTitle: string;
  front: string;
  back: string;
  keyTakeaway: string;
  example: string;
  difficulty: DifficultyLevel;
  mastery: MasteryLevel;
}

export interface MindMapNode {
  id: string;
  name: string;
  summary: string;
  children: MindMapNode[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subTopic: string;
}

export interface QuizScore {
  id: string;
  label: string;
  score: number;
  total: number;
  completedAt: string;
  missedSubTopics: string[];
}

export interface StudySet {
  id: string;
  createdAt: string;
  topic: string;
  summary: string;
  subTopics: SubTopic[];
  flashcards: Flashcard[];
  mindMap: MindMapNode;
  quizScores: QuizScore[];
}

export interface UploadedStudyFile {
  name: string;
  mimeType: string;
  size: number;
  data: string; // data URL
}

export interface DashboardAnalysis {
  headline: string;
  strengths: string[];
  focusAreas: string[];
  nextStep: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
}
