import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ChatMessage } from '../types';
import { sendTutorMessage, type TutorHistoryEntry } from '../services/geminiService';
import { SendIcon, XIcon } from './icons';

interface TutorBotProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorBot: React.FC<TutorBotProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'bot', text: 'Hello! I am your AI Tutor. Ask me anything about your topic.' },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = useCallback(async () => {
    if (!input.trim()) return;

    const userMessage: ChatMessage = { sender: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setIsLoading(true);

    try {
      const history: TutorHistoryEntry[] = messages
        .slice(1) // Remove initial bot greeting
        .map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }],
        }));

      const replyText = await sendTutorMessage(history, currentInput);
      const botMessage: ChatMessage = { sender: 'bot', text: replyText };
      setMessages(prev => [...prev, botMessage]);
    } catch (error) {
      console.error('AI Tutor error:', error);
      const errorMessage: ChatMessage = {
        sender: 'bot',
        text: 'Sorry, I encountered an error. Please try again.',
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [input, messages]);

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-24 right-6 w-full max-w-sm h-[70vh] max-h-[600px] z-50 flex flex-col rounded-2xl shadow-2xl bg-gray-900/70 backdrop-blur-lg border border-gray-700 animate-fade-in-up">
      <div className="bg-gradient-to-r from-purple-700 to-indigo-700 text-white p-4 rounded-t-2xl flex justify-between items-center">
        <h3 className="font-bold text-lg">AI Tutor</h3>
        <button onClick={onClose} className="text-gray-300 hover:text-white">
          <XIcon className="h-6 w-6" />
        </button>
      </div>
      <div className="flex-grow p-4 overflow-y-auto">
        <div className="space-y-4">
          {messages.map((msg, index) => (
            <div key={index} className={`flex items-end gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-xs md:max-w-sm px-4 py-3 rounded-2xl ${
                  msg.sender === 'user' 
                    ? 'bg-gradient-to-br from-purple-600 to-indigo-600 text-white rounded-br-none' 
                    : 'bg-gray-800 text-gray-200 rounded-bl-none'
                }`}
              >
                <p className="text-sm leading-relaxed">{msg.text}</p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
               <div className="max-w-xs md:max-w-sm px-4 py-3 rounded-2xl bg-gray-800 rounded-bl-none">
                  <div className="flex items-center space-x-2">
                      <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></span>
                      <span style={{animationDelay: '0.1s'}} className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></span>
                      <span style={{animationDelay: '0.2s'}} className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></span>
                  </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      <div className="p-3 border-t border-gray-700">
        <div className="flex items-center bg-gray-800 rounded-xl">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !isLoading && handleSend()}
            placeholder="Ask a question..."
            className="w-full bg-transparent px-4 py-2 text-white focus:outline-none"
            disabled={isLoading}
          />
          <button onClick={handleSend} disabled={isLoading || !input.trim()} className="p-3 text-purple-400 disabled:text-gray-600 transition-colors">
            <SendIcon className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
};