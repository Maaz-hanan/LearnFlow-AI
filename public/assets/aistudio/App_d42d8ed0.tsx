
import React, { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { Home } from './components/Home';
import { LearningJourney } from './components/LearningJourney';
import { Dashboard } from './components/Dashboard';
import type { StudyPlan, UserProgress } from './types';
import { AppView } from './types';
import { TutorBot } from './components/TutorBot';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.Home);
  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);
  const [userProgress, setUserProgress] = useState<UserProgress>({
    completedTopics: [],
    quizScores: [],
    badges: [],
  });
  const [topic, setTopic] = useState<string>('');
  const [isTutorBotOpen, setIsTutorBotOpen] = useState<boolean>(false);

  const handlePlanGenerated = useCallback((plan: StudyPlan, topic: string) => {
    setStudyPlan(plan);
    setTopic(topic);
    setUserProgress({
      completedTopics: [],
      quizScores: [],
      badges: [],
    });
    setView(AppView.Learning);
  }, []);

  const handleFinishJourney = useCallback((progress: UserProgress) => {
    setUserProgress(progress);
    setView(AppView.Dashboard);
  }, []);
  
  const handleNavigate = useCallback((newView: AppView) => {
    if (newView === AppView.Home) {
      setStudyPlan(null);
      setTopic('');
    }
    setView(newView);
  }, []);

  const renderContent = () => {
    switch (view) {
      case AppView.Learning:
        return studyPlan && <LearningJourney studyPlan={studyPlan} topic={topic} onFinish={handleFinishJourney} />;
      case AppView.Dashboard:
        return <Dashboard userProgress={userProgress} topic={topic} onNavigate={handleNavigate} />;
      case AppView.Home:
      default:
        return <Home onPlanGenerated={handlePlanGenerated} />;
    }
  };

  return (
    <div className="min-h-screen font-sans text-white flex flex-col">
      <Header 
        currentView={view} 
        onNavigate={handleNavigate} 
        isStudyPlanActive={!!studyPlan} 
      />
      <main className="flex-grow container mx-auto p-4 md:p-8">
        {renderContent()}
      </main>
      <TutorBot isOpen={isTutorBotOpen} onClose={() => setIsTutorBotOpen(false)} />
      <button
        onClick={() => setIsTutorBotOpen(true)}
        className="fixed bottom-6 right-6 bg-gradient-to-br from-purple-600 to-indigo-600 text-white rounded-full p-4 shadow-2xl transition-transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-purple-400 focus:ring-opacity-50 animate-pulse-glow"
        aria-label="Open AI Tutor"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 2a6 6 0 00-6 6v3.586l-1.707 1.707A1 1 0 003 15h14a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
          <path fillRule="evenodd" d="M18 8a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
        </svg>
      </button>
    </div>
  );
};

export default App;
