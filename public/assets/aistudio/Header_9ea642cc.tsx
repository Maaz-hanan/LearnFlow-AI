import React from 'react';
import { AppView } from '../types';
import { LogoIcon } from './icons';

interface HeaderProps {
    currentView: AppView;
    onNavigate: (view: AppView) => void;
    isStudyPlanActive: boolean;
}

export const Header: React.FC<HeaderProps> = ({ currentView, onNavigate, isStudyPlanActive }) => {
    const NavLink: React.FC<{ view: AppView; children: React.ReactNode; disabled?: boolean }> = ({ view, children, disabled }) => {
        const isActive = currentView === view;
        return (
            <button
                onClick={() => onNavigate(view)}
                disabled={disabled}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                    isActive
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                        : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
                {children}
            </button>
        );
    };
    
    return (
        <header className="bg-gray-900/70 backdrop-blur-lg shadow-lg sticky top-0 z-50">
            <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <div className="flex items-center">
                        <div className="flex-shrink-0">
                            <div className="flex items-center space-x-3 text-white cursor-pointer" onClick={() => onNavigate(AppView.Home)}>
                                <LogoIcon className="h-8 w-8 text-purple-400" />
                                <span className="text-xl font-bold">LearnFlow AI</span>
                            </div>
                        </div>
                    </div>
                    <div>
                        <div className="ml-4 sm:ml-10 flex items-baseline space-x-1 sm:space-x-2 bg-gray-800/50 p-1 rounded-full">
                            <NavLink view={AppView.Home}>Home</NavLink>
                            <NavLink view={AppView.Learning} disabled={!isStudyPlanActive}>Learning Journey</NavLink>
                            <NavLink view={AppView.Dashboard} disabled={!isStudyPlanActive}>Dashboard</NavLink>
                        </div>
                    </div>
                </div>
            </nav>
        </header>
    );
};
