
import React, { useState, useCallback } from 'react';
import { Layout } from './components/Layout';
import { Uploader } from './components/Uploader';
import { QuestionCard } from './components/QuestionCard';
import { AppState, Question, GradingResult } from './types';
import { extractTextFromPdf } from './services/pdfProcessor';
import { analyzePdfContent, gradeAnswer } from './services/geminiService';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.UPLOAD);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [gradingResult, setGradingResult] = useState<GradingResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleFileUpload = async (file: File) => {
    try {
      setIsAnalyzing(true);
      setState(AppState.ANALYZING);
      
      const text = await extractTextFromPdf(file);
      const extractedQuestions = await analyzePdfContent(text);
      
      if (extractedQuestions.length === 0) {
        alert("Could not find any clear questions and marking schemes in this document. Please try a different PDF.");
        setState(AppState.UPLOAD);
        setIsAnalyzing(false);
        return;
      }

      setQuestions(extractedQuestions);
      setState(AppState.SESSION);
    } catch (error) {
      console.error(error);
      alert("Error processing PDF. Please try again.");
      setState(AppState.UPLOAD);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!questions[currentIndex] || !currentAnswer.trim()) return;

    setIsProcessing(true);
    try {
      const result = await gradeAnswer(questions[currentIndex], currentAnswer);
      setGradingResult(result);
      
      // If failed, user will see the retry button (managed in QuestionCard)
      // If passed, user will see the next button (managed in QuestionCard)
    } catch (error) {
      console.error(error);
      alert("Failed to grade answer. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(prev => prev + 1);
      setCurrentAnswer('');
      setGradingResult(null);
    } else {
      setState(AppState.COMPLETE);
    }
  };

  const resetSession = () => {
    setState(AppState.UPLOAD);
    setQuestions([]);
    setCurrentIndex(0);
    setCurrentAnswer('');
    setGradingResult(null);
  };

  return (
    <Layout>
      {state === AppState.UPLOAD && (
        <Uploader onUpload={handleFileUpload} isLoading={isAnalyzing} />
      )}

      {state === AppState.ANALYZING && (
        <div className="flex flex-col items-center justify-center h-96 space-y-6">
          <div className="relative w-24 h-24">
            <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
          </div>
          <div className="text-center">
            <h3 className="text-xl font-bold text-slate-800">Analyzing Document</h3>
            <p className="text-slate-500">Extracting questions and marking schemes...</p>
          </div>
        </div>
      )}

      {state === AppState.SESSION && questions[currentIndex] && (
        <QuestionCard
          question={questions[currentIndex]}
          currentIndex={currentIndex}
          total={questions.length}
          answer={currentAnswer}
          setAnswer={setCurrentAnswer}
          onSubmit={handleSubmitAnswer}
          onNext={handleNext}
          result={gradingResult}
          isProcessing={isProcessing}
          isRetrying={gradingResult ? !gradingResult.isPassed : false}
        />
      )}

      {state === AppState.COMPLETE && (
        <div className="text-center space-y-8 animate-in zoom-in duration-500 max-w-lg mx-auto py-12">
          <div className="bg-green-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="space-y-4">
            <h2 className="text-4xl font-black text-slate-800 tracking-tight">Session Complete!</h2>
            <p className="text-slate-500 text-lg">
              You've successfully completed all {questions.length} questions from the document. Your understanding is improving!
            </p>
          </div>
          <button
            onClick={resetSession}
            className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-2xl shadow-xl transition-all"
          >
            Start New Revision
          </button>
        </div>
      )}
    </Layout>
  );
};

export default App;
