import React, { useState, useEffect, useCallback } from 'react';
import type { UserProgress } from '../types';
import { AppView } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { generateDashboardAnalysis } from '../services/geminiService';
import { BadgeIcon, CheckCircleIcon, TrophyIcon, ShareIcon, RefreshIcon, LightbulbIcon } from './icons';

interface DashboardProps {
  userProgress: UserProgress;
  topic: string;
  onNavigate: (view: AppView) => void;
}

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string | number; colorClass: string }> = ({ icon, label, value, colorClass }) => (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 p-6 rounded-xl shadow-lg flex items-center space-x-4 transition-transform hover:scale-105 hover:border-purple-500">
        <div className={`p-4 rounded-full ${colorClass}`}>
            {icon}
        </div>
        <div>
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-gray-400">{label}</p>
        </div>
    </div>
);

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-gray-900/70 backdrop-blur-md p-3 rounded-lg border border-gray-700 shadow-xl">
                <p className="font-bold text-purple-300">{label}</p>
                <p className="text-white">{`Score : ${payload[0].value.toFixed(0)}%`}</p>
            </div>
        );
    }
    return null;
};

const AnalysisContent: React.FC<{ text: string }> = ({ text }) => {
    return (
        <div className="space-y-3 text-gray-300 text-sm">
            {text.split('\n').map((line, index) => {
                if (line.trim() === '') return null; // Skip empty lines

                if (line.trim().startsWith('* ')) {
                    return (
                        <div key={index} className="flex items-start">
                            <span className="mr-2 mt-1 text-purple-400 flex-shrink-0">•</span>
                            <span>{line.substring(2)}</span>
                        </div>
                    );
                }

                const parts = line.split(/(\*\*.*?\*\*)/g).filter(Boolean);
                const renderedLine = parts.map((part, i) =>
                    part.startsWith('**') && part.endsWith('**') ? 
                    <strong key={i} className="font-bold text-white">{part.slice(2, -2)}</strong> : 
                    part
                );

                return <p key={index}>{renderedLine}</p>;
            })}
        </div>
    );
};


export const Dashboard: React.FC<DashboardProps> = ({ userProgress, topic, onNavigate }) => {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState<boolean>(true);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  const chartData = userProgress.quizScores.map((score, index) => ({
    name: `${score.quizType === 'micro' ? 'Micro-Quiz' : 'Final Quiz'} ${score.quizType === 'micro' ? index + 1 : ''}`.trim(),
    score: (score.score / score.total) * 100,
  }));

  const averageScore = chartData.length > 0 ? Math.round(chartData.reduce((acc, item) => acc + item.score, 0) / chartData.length) : 0;

  const fetchAnalysis = useCallback(async () => {
    setIsLoadingAnalysis(true);
    setAnalysisError(null);
    try {
      const result = await generateDashboardAnalysis(userProgress, topic);
      setAnalysis(result);
    } catch (err) {
      console.error("Failed to generate dashboard analysis:", err);
      setAnalysisError("Couldn't generate AI insights. Please try again later.");
    } finally {
      setIsLoadingAnalysis(false);
    }
  }, [userProgress, topic]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);


  return (
    <div className="animate-fade-in-up space-y-8">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">Your Progress Dashboard</h2>
          <p className="text-xl text-gray-300 mt-2">Amazing work on mastering "{topic}"!</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-gray-700/50 hover:bg-gray-700 rounded-lg transition-colors font-semibold border border-gray-600">
          <ShareIcon className="h-5 w-5" />
          <span>Share Achievement</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
            icon={<TrophyIcon className="h-8 w-8 text-yellow-300" />} 
            label="Average Score" 
            value={`${averageScore}%`}
            colorClass="bg-yellow-500/10"
        />
        <StatCard 
            icon={<CheckCircleIcon className="h-8 w-8 text-green-300" />} 
            label="Topics Completed" 
            value={userProgress.completedTopics.length}
            colorClass="bg-green-500/10"
        />
        <StatCard 
            icon={<BadgeIcon className="h-8 w-8 text-blue-300" />} 
            label="Badges Earned" 
            value={userProgress.badges.length}
            colorClass="bg-blue-500/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 bg-gray-800/50 backdrop-blur-sm border border-gray-700 p-6 rounded-xl shadow-lg">
          <h3 className="text-2xl font-bold mb-4 text-purple-300">Quiz Performance</h3>
          {chartData.length > 0 ? (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 20, left: -15, bottom: 5 }}>
                  <defs>
                    <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#A78BFA" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.4}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.1)" />
                  <XAxis dataKey="name" stroke="#A0AEC0" />
                  <YAxis stroke="#A0AEC0" unit="%" />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(139, 92, 246, 0.1)' }}/>
                  <Legend wrapperStyle={{ color: '#E2E8F0' }} />
                  <Bar dataKey="score" fill="url(#colorUv)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-80 flex items-center justify-center text-gray-500">
                No quiz data yet. Complete a topic to see your performance.
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 p-6 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold mb-4 text-purple-300">Mastered Concepts</h3>
                <ul className="space-y-3 max-h-40 overflow-y-auto pr-2">
                    {userProgress.completedTopics.length > 0 ? userProgress.completedTopics.map((topicItem, index) => (
                        <li key={index} className="flex items-center text-gray-300">
                            <CheckCircleIcon className="h-5 w-5 text-green-400 mr-3 flex-shrink-0" />
                            <span>{topicItem}</span>
                        </li>
                    )) : <p className="text-gray-500">No topics completed yet.</p>}
                </ul>
            </div>

            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 p-6 rounded-xl shadow-lg">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-purple-300 flex items-center gap-2">
                        <LightbulbIcon className="h-6 w-6 text-yellow-300" />
                        AI Performance Insights
                    </h3>
                     <button onClick={fetchAnalysis} disabled={isLoadingAnalysis} className="text-xs text-gray-400 hover:text-white disabled:opacity-50">
                        <RefreshIcon className={`h-4 w-4 ${isLoadingAnalysis ? 'animate-spin' : ''}`} />
                    </button>
                </div>
                <div className="min-h-[120px]">
                    {isLoadingAnalysis ? (
                        <div className="flex items-center justify-center h-full text-gray-400">
                           <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-purple-500 mr-3"></div>
                           <span>Analyzing performance...</span>
                        </div>
                    ) : analysisError ? (
                        <div className="text-center text-red-400">{analysisError}</div>
                    ) : analysis ? (
                        <AnalysisContent text={analysis} />
                    ) : null}
                </div>
            </div>
          
            <div className="bg-gradient-to-br from-purple-600 to-indigo-700 p-6 rounded-xl text-center shadow-2xl flex flex-col items-center">
                <h3 className="text-xl font-bold mb-3">Ready for a new challenge?</h3>
                <p className="text-purple-200 mb-4">Keep the momentum going and expand your knowledge.</p>
                <button 
                    onClick={() => onNavigate(AppView.Home)} 
                    className="flex items-center gap-2 mt-2 px-6 py-3 bg-white text-purple-700 font-bold rounded-lg shadow-md hover:bg-gray-200 transition-transform hover:scale-105"
                >
                    <RefreshIcon className="h-5 w-5"/>
                    Start a New Journey
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};