import React, { useState, useEffect } from 'react';
import { X, Clock, Star, CheckCircle, Bookmark, RotateCcw, Building, Calendar, User, Tag } from 'lucide-react';
import { Question, UserProgress } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface QuestionModalProps {
  question: Question;
  isOpen: boolean;
  onClose: () => void;
  onProgressUpdate?: () => void;
}

const QuestionModal: React.FC<QuestionModalProps> = ({
  question,
  isOpen,
  onClose,
  onProgressUpdate
}) => {
  const { user, userProfile } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [notes, setNotes] = useState('');
  const [difficultyRating, setDifficultyRating] = useState<number>(0);
  const [showNotes, setShowNotes] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && isSupabaseConfigured && isOpen) {
      fetchProgress();
    }
  }, [user, question.id, isOpen]);

  const fetchProgress = async () => {
    if (!supabase || !user) return;

    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('question_id', question.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching progress:', error);
        return;
      }

      if (data) {
        setProgress(data);
        setNotes(data.notes || '');
        setDifficultyRating(data.difficulty_rating || 0);
      }
    } catch (error) {
      console.error('Error fetching progress:', error);
    }
  };

  const startSession = () => {
    setSessionStartTime(new Date());
    setIsSessionActive(true);
    updateProgress('attempted');
  };

  const endSession = async (status: 'completed' | 'attempted') => {
    if (!sessionStartTime) return;

    const endTime = new Date();
    const timeSpent = Math.floor((endTime.getTime() - sessionStartTime.getTime()) / 1000 / 60);

    // Save practice session
    if (supabase && user) {
      try {
        await supabase.from('practice_sessions').insert({
          user_id: user.id,
          question_id: question.id,
          started_at: sessionStartTime.toISOString(),
          completed_at: endTime.toISOString(),
          time_spent: timeSpent * 60, // Convert to seconds
          notes: notes || null,
          difficulty_rating: difficultyRating || null
        });
      } catch (error) {
        console.error('Error saving practice session:', error);
      }
    }

    await updateProgress(status, timeSpent);
    setIsSessionActive(false);
    setSessionStartTime(null);
  };

  const updateProgress = async (
    status: UserProgress['status'], 
    additionalTime: number = 0
  ) => {
    if (!supabase || !user) return;

    setLoading(true);
    try {
      const now = new Date().toISOString();
      const progressData = {
        user_id: user.id,
        question_id: question.id,
        status,
        last_attempted: now,
        attempts: (progress?.attempts || 0) + (status === 'attempted' || status === 'completed' ? 1 : 0),
        time_spent: (progress?.time_spent || 0) + additionalTime,
        notes: notes || null,
        difficulty_rating: difficultyRating || null,
        updated_at: now
      };

      if (progress) {
        const { error } = await supabase
          .from('user_progress')
          .update(progressData)
          .eq('id', progress.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('user_progress')
          .insert({ ...progressData, created_at: now })
          .select()
          .single();

        if (error) throw error;
        setProgress(data);
      }

      await fetchProgress();
      onProgressUpdate?.();
    } catch (error) {
      console.error('Error updating progress:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleBookmark = async () => {
    const newStatus = progress?.status === 'bookmarked' ? 'not_attempted' : 'bookmarked';
    await updateProgress(newStatus);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">{question.title}</h2>
            <div className="flex items-center space-x-4 text-sm text-gray-500">
              <div className="flex items-center">
                <Building className="w-4 h-4 mr-1" />
                {question.company}
              </div>
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-1" />
                {question.year}
              </div>
              <div className="flex items-center">
                <User className="w-4 h-4 mr-1" />
                {question.uploader_name}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Question Content */}
          <div className="flex-1 p-6 overflow-y-auto">
            {question.description && (
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Context</h3>
                <p className="text-gray-700 leading-relaxed">{question.description}</p>
              </div>
            )}

            {question.question_text && (
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Questions</h3>
                <div className="bg-gray-50 rounded-lg p-4">
                  <pre className="whitespace-pre-wrap text-gray-800 font-mono text-sm leading-relaxed">
                    {question.question_text}
                  </pre>
                </div>
              </div>
            )}

            {question.tags && question.tags.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {question.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                    >
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Practice Area */}
            <div className="bg-blue-50 rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Practice Area</h3>
              <div className="space-y-4">
                <textarea
                  placeholder="Write your solution, approach, or notes here..."
                  className="w-full h-32 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                
                {/* Difficulty Rating */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Rate Difficulty
                  </label>
                  <div className="flex space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => setDifficultyRating(star)}
                        className="p-1"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= difficultyRating
                              ? 'text-yellow-400 fill-current'
                              : 'text-gray-300 hover:text-yellow-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          {user && userProfile?.role !== 'alumni' && (
            <div className="w-80 border-l border-gray-200 p-6 bg-gray-50">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Practice Tracker</h3>
              
              {/* Progress Stats */}
              {progress && (
                <div className="bg-white rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-3 gap-4 text-center text-sm">
                    <div>
                      <div className="font-semibold text-gray-900">{progress.attempts}</div>
                      <div className="text-gray-500">Attempts</div>
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">{progress.time_spent || 0}m</div>
                      <div className="text-gray-500">Time Spent</div>
                    </div>
                    <div>
                      <div className="flex justify-center">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3 h-3 ${
                              star <= (progress.difficulty_rating || 0)
                                ? 'text-yellow-400 fill-current'
                                : 'text-gray-300'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="text-gray-500">Difficulty</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Session Timer */}
              {isSessionActive && sessionStartTime && (
                <div className="bg-blue-100 border border-blue-200 rounded-lg p-4 mb-4">
                  <div className="flex items-center text-blue-700">
                    <Clock className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">
                      Session in progress...
                    </span>
                  </div>
                  <div className="text-xs text-blue-600 mt-1">
                    Started: {sessionStartTime.toLocaleTimeString()}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-3">
                {!isSessionActive ? (
                  <button
                    onClick={startSession}
                    className="w-full flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Clock className="w-4 h-4 mr-2" />
                    Start Practice Session
                  </button>
                ) : (
                  <div className="space-y-2">
                    <button
                      onClick={() => endSession('completed')}
                      disabled={loading}
                      className="w-full flex items-center justify-center px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Mark as Completed
                    </button>
                    <button
                      onClick={() => endSession('attempted')}
                      disabled={loading}
                      className="w-full flex items-center justify-center px-4 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      End Session
                    </button>
                  </div>
                )}

                <button
                  onClick={toggleBookmark}
                  disabled={loading}
                  className={`w-full flex items-center justify-center px-4 py-3 rounded-lg transition-colors disabled:opacity-50 ${
                    progress?.status === 'bookmarked'
                      ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <Bookmark className="w-4 h-4 mr-2" />
                  {progress?.status === 'bookmarked' ? 'Remove Bookmark' : 'Bookmark Question'}
                </button>
              </div>

              {/* Current Status */}
              {progress && (
                <div className="mt-4 p-3 bg-white rounded-lg">
                  <div className="text-sm text-gray-600 mb-1">Current Status</div>
                  <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                    progress.status === 'completed' ? 'bg-green-100 text-green-800' :
                    progress.status === 'attempted' ? 'bg-yellow-100 text-yellow-800' :
                    progress.status === 'bookmarked' ? 'bg-blue-100 text-blue-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {progress.status === 'completed' && <CheckCircle className="w-3 h-3 mr-1" />}
                    {progress.status === 'attempted' && <RotateCcw className="w-3 h-3 mr-1" />}
                    {progress.status === 'bookmarked' && <Bookmark className="w-3 h-3 mr-1" />}
                    {progress.status.replace('_', ' ').toUpperCase()}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuestionModal;