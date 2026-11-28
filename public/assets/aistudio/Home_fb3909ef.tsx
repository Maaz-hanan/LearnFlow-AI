
import React, { useState, useCallback, useRef } from 'react';
import { generateStudyPlan } from '../services/geminiService';
import type { StudyPlan } from '../types';
import { Loader } from './Loader';
import { 
    UploadIcon, 
    XCircleIcon,
    FlowchartIcon,
    CardIcon,
    CheckCircleIcon,
    MindMapIcon,
    ChartBarIcon,
    ChatBubbleIcon
} from './icons';

interface HomeProps {
  onPlanGenerated: (plan: StudyPlan, topic: string) => void;
}

interface UploadedFile {
    name: string;
    mimeType: string;
    data: string; // data URL
}

// FIX: Corrected the type of the 'icon' prop to be more specific.
// This resolves a TypeScript error where `React.cloneElement` could not verify
// that `className` was a valid property for the passed `icon` element.
const FeatureCard: React.FC<{ icon: React.ReactElement<{ className?: string }>; title: string; description: string }> = ({ icon, title, description }) => (
  <div className="bg-gray-800/40 backdrop-blur-sm border border-gray-700 p-6 rounded-2xl shadow-lg transition-all duration-300 hover:border-purple-500 hover:scale-105 hover:-translate-y-2 text-left h-full">
    <div className="flex items-center justify-center h-12 w-12 rounded-full bg-gradient-to-br from-purple-600 to-indigo-600 mb-4">
      {React.cloneElement(icon, { className: 'h-6 w-6 text-white' })}
    </div>
    <h3 className="text-xl font-bold mb-2 text-white">{title}</h3>
    <p className="text-gray-400 text-sm leading-relaxed">{description}</p>
  </div>
);


export const Home: React.FC<HomeProps> = ({ onPlanGenerated }) => {
  const [topic, setTopic] = useState('');
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!topic.trim() && !file) {
      setError('Please enter a topic or upload a file to learn.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const plan = await generateStudyPlan(topic, file ?? undefined);
      onPlanGenerated(plan, plan.topic);
    } catch (err) {
      setError('Failed to generate study plan. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [topic, file, onPlanGenerated]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
        const allowedTypes = [
            'application/pdf', 
            'text/plain', 
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ];

        if (!allowedTypes.includes(selectedFile.type)) {
            setError('Unsupported file type. Please upload a PDF, DOCX, PPT, or TXT file.');
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const result = e.target?.result as string;
            setFile({
                name: selectedFile.name,
                mimeType: selectedFile.type,
                data: result,
            });
            setTopic('');
            setError(null);
        };
        reader.onerror = () => {
            setError('Failed to read the file.');
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
        reader.readAsDataURL(selectedFile);
    }
  };

  const handleClearFile = () => {
      setFile(null);
      if (fileInputRef.current) {
          fileInputRef.current.value = "";
      }
  };
  
  const handleTopicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTopic(e.target.value);
    if (e.target.value && file) {
        handleClearFile();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center text-center py-12 animate-fade-in-up">
      <h1 className="text-5xl md:text-6xl font-extrabold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
        Welcome to LearnFlow AI
      </h1>
      <p className="text-lg text-gray-300 max-w-2xl mb-10">
        Your personal AI-powered learning companion. Start by telling us what you want to learn, or upload your study material.
      </p>

      <div className="w-full max-w-2xl bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-8">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-72">
            <Loader />
            <p className="mt-6 text-lg animate-pulse text-gray-300">Crafting your personalized journey...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="topic" className="sr-only">Enter Topic</label>
              <input
                id="topic"
                type="text"
                value={topic}
                onChange={handleTopicChange}
                placeholder="e.g., 'Quantum Computing' or 'History of Ancient Rome'"
                className="w-full px-5 py-4 bg-gray-900/70 border-2 border-gray-700 rounded-lg focus:ring-purple-500 focus:border-purple-500 transition duration-300 text-white placeholder-gray-500 text-lg"
              />
            </div>
            
            {file && (
                <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-lg text-left border border-gray-700">
                    <p className="text-sm text-gray-300 flex-grow truncate mr-2">
                        File selected: <span className="font-medium text-white">{file.name}</span>
                    </p>
                    <button type="button" onClick={handleClearFile} className="text-gray-400 hover:text-white flex-shrink-0">
                        <XCircleIcon className="h-6 w-6" />
                    </button>
                </div>
            )}

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-gray-700"></div>
              <span className="flex-shrink mx-4 text-gray-500">or</span>
              <div className="flex-grow border-t border-gray-700"></div>
            </div>
            <div>
              <label
                htmlFor="file-upload"
                className="relative cursor-pointer bg-gray-900/50 hover:bg-gray-900/70 rounded-lg font-medium text-purple-400 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 focus-within:ring-purple-500 transition-colors w-full flex items-center justify-center py-4 border-2 border-dashed border-gray-700 hover:border-purple-500"
              >
                <UploadIcon className="w-6 h-6 mr-3" />
                <span>Upload study material (PDF, DOCX...)</span>
                <input ref={fileInputRef} id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} />
              </label>
               <p className="text-xs text-gray-500 mt-2">The AI will analyze the file content to create your learning plan.</p>
            </div>
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button
              type="submit"
              className="w-full py-4 px-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-lg rounded-lg shadow-lg transform hover:scale-105 transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-purple-400 focus:ring-opacity-50"
            >
              Generate My Learning Path
            </button>
          </form>
        )}
      </div>
      
      <div className="mt-24 w-full max-w-6xl">
        <div className="relative mb-12">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-gray-700" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-gray-950 px-4 text-2xl font-medium text-gray-400" style={{ backgroundImage: 'linear-gradient(to top, #030712 0%, transparent 100%)' }}>A Smarter Way to Learn</span>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <FeatureCard
            icon={<FlowchartIcon />}
            title="Personalized Learning Paths"
            description="Our AI analyzes your topic or document and crafts a unique, step-by-step curriculum just for you, from basics to advanced concepts."
          />
          <FeatureCard
            icon={<CardIcon />}
            title="Interactive Flashcards"
            description="Master key concepts with dynamic flashcards featuring AI-generated content, stunning visuals, and text-to-speech audio for auditory learners."
          />
          <FeatureCard
            icon={<CheckCircleIcon />}
            title="Smart Quizzes"
            description="Test your knowledge with intelligent micro-quizzes and a final exam. Get instant feedback to reinforce learning and track your progress."
          />
          <FeatureCard
            icon={<MindMapIcon />}
            title="Visual Mind Maps"
            description="Grasp complex topics at a glance. Generate beautiful, hierarchical mind maps to visualize connections and organize information effectively."
          />
          <FeatureCard
            icon={<ChatBubbleIcon />}
            title="24/7 AI Tutor"
            description="Never get stuck again. Our friendly AI Tutor is available anytime to answer your questions, explain concepts, and provide guidance."
          />
          <FeatureCard
            icon={<ChartBarIcon />}
            title="Progress Dashboard"
            description="Stay motivated by tracking your achievements. View detailed stats, quiz performance, and AI-powered insights on your personal dashboard."
          />
        </div>
      </div>
    </div>
  );
};
