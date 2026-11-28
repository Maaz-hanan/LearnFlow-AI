
import React, { useState, useEffect, useCallback } from 'react';
import type { StudyPlan, SubTopic, Flashcard, QuizQuestion, UserProgress, MindMapNode } from '../types';
import { generateFlashcardContent, generateFlashcardImage, generateQuiz, generateMindMap } from '../services/geminiService';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { Loader } from './Loader';
import { MindMapView } from './MindMapView';
import { CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, XIcon, CardIcon, FlowchartIcon, LockIcon, CurrentIcon, MindMapIcon, PlayCircleIcon, PauseCircleIcon, StopCircleIcon } from './icons';

interface LearningJourneyProps {
  studyPlan: StudyPlan;
  topic: string;
  onFinish: (progress: UserProgress) => void;
}

const FlashcardView: React.FC<{
    flashcard: Flashcard;
    onTogglePlayPause: (text: string) => void;
    onStopAudio: () => void;
    playbackState: 'idle' | 'loading' | 'playing' | 'paused';
    isThisCardPlaying: boolean;
    onOpenMindMap: () => void;
    isMindMapLoading: boolean;
}> = ({ flashcard, onTogglePlayPause, onStopAudio, playbackState, isThisCardPlaying, onOpenMindMap, isMindMapLoading }) => (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-4xl animate-fade-in-up">
        <h3 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 mb-4">{flashcard.title}</h3>
        <div className="grid md:grid-cols-2 gap-8 items-center">
            <div className="prose prose-invert max-w-none text-gray-300 text-lg leading-relaxed">
                <p>{flashcard.content}</p>
            </div>
            <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-1000 animate-tilt"></div>
                <img src={flashcard.imageUrl} alt={flashcard.title} className="relative rounded-xl shadow-lg w-full h-auto object-cover aspect-video" />
                <div className="absolute top-3 right-3 flex gap-2">
                     <button
                        onClick={onOpenMindMap}
                        disabled={isMindMapLoading}
                        className="bg-black/50 backdrop-blur-sm text-white p-2 rounded-full hover:bg-black/75 transition disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="View Mind Map"
                    >
                       {isMindMapLoading ? <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent"></div> : <MindMapIcon className="h-6 w-6" />}
                    </button>
                    
                    {(playbackState === 'playing' || playbackState === 'paused') && isThisCardPlaying && (
                         <button
                            onClick={onStopAudio}
                            className="bg-black/50 backdrop-blur-sm text-white p-2 rounded-full hover:bg-black/75 transition"
                            aria-label="Stop Audio"
                        >
                            <StopCircleIcon className="h-6 w-6" />
                        </button>
                    )}
                    
                    <button
                        onClick={() => onTogglePlayPause(flashcard.content)}
                        disabled={isThisCardPlaying && playbackState === 'loading'}
                        className="bg-black/50 backdrop-blur-sm text-white p-2 rounded-full hover:bg-black/75 transition disabled:cursor-not-allowed disabled:opacity-50"
                         aria-label={
                            isThisCardPlaying && playbackState === 'playing' ? 'Pause Audio' : 
                            isThisCardPlaying && playbackState === 'paused' ? 'Resume Audio' :
                            'Play Audio'
                        }
                    >
                       {isThisCardPlaying && playbackState === 'loading' ? (
                            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        ) : isThisCardPlaying && playbackState === 'playing' ? (
                            <PauseCircleIcon className="h-6 w-6" />
                        ) : (
                            <PlayCircleIcon className="h-6 w-6" />
                        )}
                    </button>
                </div>
            </div>
        </div>
    </div>
);

const QuizView: React.FC<{
    questions: QuizQuestion[];
    onSubmit: (answers: string[]) => void;
    quizType: 'micro' | 'final';
}> = ({ questions, onSubmit, quizType }) => {
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [selectedAnswers, setSelectedAnswers] = useState<string[]>(new Array(questions.length).fill(''));

    const handleSelectOption = (option: string) => {
        // Lock answer once selected
        if (selectedAnswers[currentQuestionIndex]) return;

        const newAnswers = [...selectedAnswers];
        newAnswers[currentQuestionIndex] = option;
        setSelectedAnswers(newAnswers);
    };

    const handleNext = () => {
        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        } else {
            onSubmit(selectedAnswers);
        }
    };
    
    const currentQuestion = questions[currentQuestionIndex];
    const selectedAnswer = selectedAnswers[currentQuestionIndex];
    const hasAnswered = !!selectedAnswer;

    return (
        <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-2xl animate-fade-in-up">
            <h3 className="text-2xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 mb-2">
                {quizType === 'micro' ? 'Quick Check!' : 'Final Quiz'}
            </h3>
            <p className="text-center text-gray-400 mb-6">Question {currentQuestionIndex + 1} of {questions.length}</p>
            <div className="mb-6 min-h-[60px]">
                <p className="text-lg font-semibold text-white text-center">{currentQuestion.question}</p>
            </div>
            <div className="space-y-4">
                {currentQuestion.options.map((option, index) => {
                    const isSelected = selectedAnswer === option;
                    const isCorrect = option === currentQuestion.correctAnswer;
                    
                    let buttonClasses = 'w-full text-left p-4 rounded-lg border-2 transition-all duration-200 text-base font-medium';

                    if (hasAnswered) {
                        if (isCorrect) {
                            buttonClasses += ' bg-green-700/50 border-green-500 text-white font-bold shadow-lg';
                        } else if (isSelected && !isCorrect) {
                            buttonClasses += ' bg-red-700/50 border-red-500 text-white shadow-lg';
                        } else {
                            buttonClasses += ' bg-gray-800/30 border-gray-700/50 text-gray-500 opacity-70 cursor-not-allowed';
                        }
                    } else {
                        // Before answering
                        buttonClasses += ' bg-gray-900/50 border-gray-700 hover:bg-gray-700/70 hover:border-purple-500';
                    }

                    return (
                        <button
                            key={index}
                            onClick={() => handleSelectOption(option)}
                            disabled={hasAnswered}
                            className={buttonClasses}
                        >
                            {option}
                        </button>
                    );
                })}
            </div>
            <button
                onClick={handleNext}
                disabled={!selectedAnswers[currentQuestionIndex]}
                className="w-full mt-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 shadow-lg"
            >
                {currentQuestionIndex < questions.length - 1 ? 'Next Question' : 'Submit Answers'}
            </button>
        </div>
    );
};

export const LearningJourney: React.FC<LearningJourneyProps> = ({ studyPlan, topic, onFinish }) => {
    const [currentStep, setCurrentStep] = useState(0);
    const [flashcards, setFlashcards] = useState<Record<number, Flashcard>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [quizState, setQuizState] = useState<'idle' | 'micro' | 'final' | 'results'>('idle');
    const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
    const [lastQuizResult, setLastQuizResult] = useState<{ score: number; total: number; incorrect: QuizQuestion[] } | null>(null);
    const [userProgress, setUserProgress] = useState<UserProgress>({ completedTopics: [], quizScores: [], badges: [] });
    const [viewMode, setViewMode] = useState<'card' | 'flowchart'>('card');
    const [isMindMapOpen, setIsMindMapOpen] = useState(false);
    const [mindMapData, setMindMapData] = useState<Record<number, MindMapNode>>({});
    const [isMindMapLoading, setIsMindMapLoading] = useState(false);

    const { togglePlayPause, stop, playbackState, currentText } = useAudioPlayer();

    const fetchFlashcard = useCallback(async (step: number) => {
        if (flashcards[step] || step >= studyPlan.subTopics.length) return;
        
        setIsLoading(true);
        setError(null);
        try {
            const subTopic = studyPlan.subTopics[step];
            const [contentResult, imageResult] = await Promise.allSettled([
                generateFlashcardContent(subTopic.title),
                generateFlashcardImage(subTopic.title)
            ]);

            if (contentResult.status === 'rejected') {
                throw contentResult.reason;
            }

            const imageUrl = imageResult.status === 'fulfilled'
                ? imageResult.value
                : `https://picsum.photos/seed/${encodeURIComponent(subTopic.title)}/600/400`;

            if (imageResult.status === 'rejected') {
                console.warn('Flashcard image generation unavailable:', imageResult.reason);
            }

            setFlashcards(prev => ({ ...prev, [step]: { title: subTopic.title, content: contentResult.value, imageUrl } }));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not load learning material. Please try again.");
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    }, [studyPlan.subTopics, flashcards]);

    useEffect(() => {
        fetchFlashcard(currentStep);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentStep]);

    const handleNext = () => {
        const newProgress = { ...userProgress, completedTopics: [...new Set([...userProgress.completedTopics, studyPlan.subTopics[currentStep].title])] };
        setUserProgress(newProgress);
        
        const newStep = currentStep + 1;
        if (newStep >= studyPlan.subTopics.length) {
            startQuiz('final');
        } else {
            setCurrentStep(newStep);
            if (newStep % 3 === 0 && newStep > 0) {
                 startQuiz('micro');
            }
        }
    };
    
    const handlePrev = () => {
        if (currentStep > 0) {
            setCurrentStep(currentStep - 1);
        }
    };
    
    const startQuiz = async (type: 'micro' | 'final') => {
        setIsLoading(true);
        setError(null);
        try {
            const topicsForQuiz = type === 'micro'
                ? studyPlan.subTopics.slice(Math.max(0, currentStep - 2), currentStep + 1)
                : studyPlan.subTopics;

            const questions = await generateQuiz(topicsForQuiz.map(t => t.title), type === 'micro' ? 3 : 5);
            setQuizQuestions(questions);
            setQuizState(type);
        } catch (err) {
            setError("Could not load the quiz. Please try again.");
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleQuizSubmit = (answers: string[]) => {
        let score = 0;
        const incorrect: QuizQuestion[] = [];
        quizQuestions.forEach((q, i) => {
            if (answers[i] === q.correctAnswer) {
                score++;
            } else {
                incorrect.push(q);
            }
        });
        
        const newProgress = { ...userProgress, quizScores: [...userProgress.quizScores, { quizType: quizState as 'micro' | 'final', score, total: quizQuestions.length }] };
        
        if (quizState === 'final') {
            const finalBadge = score / quizQuestions.length > 0.8 ? "Topic Master" : "Dedicated Learner";
            newProgress.badges = [...new Set([...userProgress.badges, finalBadge])];
        } else {
             newProgress.badges = [...new Set([...userProgress.badges, "Quick Learner"])];
        }
        
        setUserProgress(newProgress);
        setLastQuizResult({ score, total: quizQuestions.length, incorrect });
        setQuizState('results');
    };

    const handleContinueLearning = () => {
        if (quizState === 'final' || quizState === 'results' && userProgress.quizScores[userProgress.quizScores.length - 1]?.quizType === 'final') {
             onFinish(userProgress);
        } else {
            setQuizState('idle');
            setLastQuizResult(null);
        }
    };
    
    const handleNodeClick = (stepIndex: number) => {
        const isCompleted = userProgress.completedTopics.includes(studyPlan.subTopics[stepIndex].title);
        if (isCompleted || stepIndex === currentStep) {
            setCurrentStep(stepIndex);
            setViewMode('card');
        }
    };
    
    const handleOpenMindMap = useCallback(async () => {
        if (mindMapData[currentStep]) {
            setIsMindMapOpen(true);
            return;
        }
        setIsMindMapLoading(true);
        try {
            const data = await generateMindMap(studyPlan.subTopics[currentStep].title);
            setMindMapData(prev => ({ ...prev, [currentStep]: data }));
            setIsMindMapOpen(true);
        } catch (error) {
            console.error("Failed to generate mind map:", error);
            setError("Sorry, the mind map could not be created.");
        } finally {
            setIsMindMapLoading(false);
        }
    }, [currentStep, mindMapData, studyPlan.subTopics]);

    const FlowchartView: React.FC<{ onNodeClick: (index: number) => void }> = ({ onNodeClick }) => (
        <div className="w-full max-w-2xl bg-gray-800/50 backdrop-blur-sm border border-gray-700 p-8 rounded-2xl shadow-2xl animate-fade-in-up">
            <h3 className="text-2xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 mb-6">Your Learning Path</h3>
            <div className="relative flex flex-col items-center">
                {studyPlan.subTopics.map((subTopic, index) => {
                    const isCompleted = userProgress.completedTopics.includes(subTopic.title) || (quizState === 'final' && index <= currentStep);
                    const isCurrent = index === currentStep && !isCompleted;
                    const isUpcoming = !isCompleted && !isCurrent;
    
                    let nodeClasses = "transition-all duration-300 ";
                    let icon: React.ReactNode;
    
                    if (isCompleted) {
                        nodeClasses += 'border-green-500/50 bg-green-900/30 hover:bg-green-900/50 cursor-pointer';
                        icon = <CheckCircleIcon className="h-6 w-6 text-green-400 flex-shrink-0" />;
                    } else if (isCurrent) {
                        nodeClasses += 'border-purple-500 bg-purple-900/30 ring-2 ring-purple-400 ring-offset-2 ring-offset-gray-900 hover:bg-purple-900/50 cursor-pointer';
                        icon = <CurrentIcon className="h-6 w-6 text-purple-300 flex-shrink-0 animate-pulse" />;
                    } else { // Upcoming
                        nodeClasses += 'border-gray-700 bg-gray-800/50 text-gray-400 cursor-not-allowed';
                        icon = <LockIcon className="h-6 w-6 text-gray-500 flex-shrink-0" />;
                    }
    
                    return (
                        <React.Fragment key={index}>
                            <div
                                className={`w-full p-4 rounded-lg border-2 text-left flex items-center gap-4 ${nodeClasses}`}
                                onClick={() => onNodeClick(index)}
                                aria-disabled={isUpcoming}
                            >
                                {icon}
                                <div className="flex-grow">
                                    <p className={`font-bold ${isUpcoming ? 'text-gray-500' : 'text-white'}`}>{subTopic.title}</p>
                                    <p className={`text-sm ${isUpcoming ? 'text-gray-600' : 'text-gray-400'}`}>{subTopic.description}</p>
                                </div>
                            </div>
    
                            {index < studyPlan.subTopics.length - 1 && (
                                <div className={`h-8 w-1 my-1 rounded-full ${isCompleted || isCurrent ? 'bg-gradient-to-b from-purple-500 to-indigo-500' : 'bg-gray-700'}`}></div>
                            )}
                        </React.Fragment>
                    );
                })}
            </div>
        </div>
    );

    const renderContent = () => {
        if (isLoading) return <div className="flex justify-center items-center h-96"><Loader /></div>;
        if (error) return <div className="text-center text-red-400">{error}</div>;

        if (quizState === 'micro' || quizState === 'final') {
            return <QuizView questions={quizQuestions} onSubmit={handleQuizSubmit} quizType={quizState} />;
        }
        
        if (quizState === 'results' && lastQuizResult) {
            const isFinal = userProgress.quizScores[userProgress.quizScores.length - 1]?.quizType === 'final';
            return (
                 <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-8 w-full max-w-2xl text-center animate-fade-in-up">
                    <h3 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 mb-4">Quiz Results!</h3>
                    <p className="text-6xl font-bold mb-4">{lastQuizResult.score} / {lastQuizResult.total}</p>
                    {lastQuizResult.incorrect.length > 0 && (
                        <div className="text-left mt-6 bg-gray-900/50 p-4 rounded-lg">
                            <h4 className="font-semibold mb-2 text-yellow-400">Areas for review:</h4>
                            <ul className="list-disc list-inside text-gray-300">
                                {lastQuizResult.incorrect.map((q, i) => <li key={i}>{q.question}</li>)}
                            </ul>
                        </div>
                    )}
                     <button onClick={handleContinueLearning} className="mt-8 w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold rounded-lg transition-all transform hover:scale-105 shadow-lg">
                        {isFinal ? "View Dashboard" : "Continue Learning"}
                    </button>
                </div>
            );
        }

        const currentFlashcard = flashcards[currentStep];
        if (currentFlashcard) {
            const isThisCardPlaying = currentText === currentFlashcard.content;
            return <FlashcardView 
                flashcard={currentFlashcard} 
                onTogglePlayPause={togglePlayPause} 
                onStopAudio={stop}
                playbackState={playbackState}
                isThisCardPlaying={isThisCardPlaying}
                onOpenMindMap={handleOpenMindMap} 
                isMindMapLoading={isMindMapLoading} 
            />;
        }
        
        return <div className="flex justify-center items-center h-96"><Loader /></div>; // Fallback loader
    };
    
    return (
        <div className="flex flex-col items-center animate-fade-in-up">
            <h2 className="text-3xl md:text-4xl font-bold mb-2 text-center">Your Journey to Master <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">{topic}</span></h2>
            <div className="flex flex-col sm:flex-row items-center gap-4 mb-8">
                <p className="text-gray-400">Topic {currentStep + 1} of {studyPlan.subTopics.length}: {studyPlan.subTopics[currentStep].title}</p>
                <div className="flex bg-gray-800/50 border border-gray-700 rounded-full p-1">
                    <button 
                        onClick={() => setViewMode('card')}
                        className={`flex items-center gap-2 px-3 py-1 text-sm rounded-full transition-colors ${viewMode === 'card' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:text-white'}`}
                    >
                        <CardIcon className="h-5 w-5"/> Card
                    </button>
                    <button 
                        onClick={() => setViewMode('flowchart')}
                        className={`flex items-center gap-2 px-3 py-1 text-sm rounded-full transition-colors ${viewMode === 'flowchart' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:text-white'}`}
                    >
                        <FlowchartIcon className="h-5 w-5"/> Path
                    </button>
                </div>
            </div>
            
            <div className="w-full flex justify-center items-start min-h-[450px]">
                {viewMode === 'flowchart' ? (
                    <FlowchartView onNodeClick={handleNodeClick} />
                ) : (
                    renderContent()
                )}
            </div>

            {viewMode === 'card' && quizState === 'idle' && (
                <div className="flex justify-between w-full max-w-4xl mt-8">
                    <button onClick={handlePrev} disabled={currentStep === 0} className="flex items-center gap-2 px-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition font-semibold">
                        <ChevronLeftIcon className="h-5 w-5" />
                        Previous
                    </button>
                    <button onClick={handleNext} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-lg transition transform hover:scale-105 shadow-lg font-semibold">
                        {currentStep === studyPlan.subTopics.length - 1 ? 'Finish & Take Final Quiz' : 'Next'}
                        <ChevronRightIcon className="h-5 w-5" />
                    </button>
                </div>
            )}
            
            {isMindMapOpen && mindMapData[currentStep] && (
                <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" onClick={() => setIsMindMapOpen(false)}>
                    <div className="w-full h-full max-w-6xl max-h-[90vh] bg-gray-900/70 border border-gray-700 rounded-2xl shadow-2xl p-4" onClick={(e) => e.stopPropagation()}>
                         <MindMapView data={mindMapData[currentStep]} />
                    </div>
                    <button onClick={() => setIsMindMapOpen(false)} className="absolute top-6 right-6 text-white bg-gray-800/50 rounded-full p-2 hover:bg-gray-700/70 transition">
                        <XIcon className="h-8 w-8" />
                    </button>
                </div>
            )}
        </div>
    );
};
