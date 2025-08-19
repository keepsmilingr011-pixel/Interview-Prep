import React, { useState, useEffect } from 'react';
import { Clock, Star, BookOpen, CheckCircle, Bookmark, RotateCcw, TrendingUp, Target, Award } from 'lucide-react';
import { Question, UserProgress, PracticeSession } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface PracticeTrackerProps {
  question: Question;
  onProgressUpdate?: () => void;
}

const PracticeTracker: React.FC<PracticeTrackerProps> = ({ question, onProgressUpdate }) => {
  const { user } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [currentSession, setCurrentSession] = useState<PracticeSession | null>(null);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [difficultyRating, setDifficultyRating] = useState<number>(0);
  const [sessionTime, setSessionTime] = useState(0);

  useEffect(() => {
    if (user && isSupabaseConfigured) {
      fetchProgress();
    }
  }, [user, question.id]);

  // Timer effect for active sessions
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (sessionStartTime) {
      interval = setInterval(() => {
        const now = new Date();
        const elapsed = Math.floor((now.getTime() - sessionStartTime.getTime()) / 1000);
        setSessionTime(elapsed);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [sessionStartTime]);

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

  const startPracticeSession = async () => {
    if (!supabase || !user) return;

    setLoading(true);
    const startTime = new Date();
    setSessionStartTime(startTime);
    setSessionTime(0);

    try {
      const { data, error } = await supabase
        .from('practice_sessions')
        .insert({
          user_id: user.id,
          question_id: question.id,
          started_at: startTime.toISOString(),
          time_spent: 0
        })
        .select()
        .single();

      if (error) throw error;
      setCurrentSession(data);

      // Update progress to attempted if not already
      await updateProgress('attempted');
    } catch (error) {
      console.error('Error starting practice session:', error);
    } finally {
      setLoading(false);
    }
  };

  const endPracticeSession = async (status: 'completed' | 'attempted' = 'completed') => {
    if (!supabase || !currentSession || !sessionStartTime) return;

    setLoading(true);
    const endTime = new Date();
    const timeSpent = Math.floor((endTime.getTime() - sessionStartTime.getTime()) / 1000);

    try {
      const { error } = await supabase
        .from('practice_sessions')
        .update({
          completed_at: endTime.toISOString(),
          time_spent: timeSpent,
          notes: notes || null,
          difficulty_rating: difficultyRating || null
        })
        .eq('id', currentSession.id);

      if (error) throw error;

      // Update overall progress
      await updateProgress(status, timeSpent);
      setCurrentSession(null);
      setSessionStartTime(null);
      setSessionTime(0);
    } catch (error) {
      console.error('Error ending practice session:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateProgress = async (
    status: UserProgress['status'], 
    additionalTime: number = 0
  ) => {
    if (!supabase || !user) return;

    try {
      const now = new Date().toISOString();
      const progressData = {
        user_id: user.id,
        question_id: question.id,
        status,
        last_attempted: now,
        attempts: (progress?.attempts || 0) + (status === 'attempted' || status === 'completed' ? 1 : 0),
        time_spent: (progress?.time_spent || 0) + Math.floor(additionalTime / 60),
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
    }
  };

  const toggleBookmark = async () => {
    const newStatus = progress?.status === 'bookmarked' ? 'not_attempted' : 'bookmarked';
    await updateProgress(newStatus);
  };

  const saveNotes = async () => {
    if (progress) {
      await updateProgress(progress.status);
    }
    setShowNotes(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!user || !isSupabaseConfigured) {
    return null;
  }

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50 border-green-200';
      case 'attempted': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'bookmarked': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'attempted': return <RotateCcw className="w-4 h-4" />;
      case 'bookmarked': return <Bookmark className="w-4 h-4" />;
      default: return <Target className="w-4 h-4" />;
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
          Practice Tracker
        </h3>
        <div className={`flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(progress?.status)}`}>
          {getStatusIcon(progress?.status)}
          <span className="ml-1 capitalize">
            {progress?.status?.replace('_', ' ') || 'Not Attempted'}
          </span>
        </div>
      </div>

      {/* Progress Stats */}
      {progress && (
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-gray-900">{progress.attempts}</div>
              <div className="text-sm text-gray-500">Attempts</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{progress.time_spent || 0}m</div>
              <div className="text-sm text-gray-500">Total Time</div>
            </div>
          </div>
          
          {progress.difficulty_rating && (
            <div className="mt-4 text-center">
              <div className="text-sm text-gray-600 mb-1">Difficulty Rating</div>
              <div className="flex justify-center">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-5 h-5 ${
                      star <= progress.difficulty_rating!
                        ? 'text-yellow-400 fill-current'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Session Timer */}
      {currentSession && sessionStartTime && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center text-blue-700">
              <Clock className="w-5 h-5 mr-2" />
              <span className="font-medium">Session Active</span>
            </div>
            <div className="text-2xl font-bold text-blue-700">
              {formatTime(sessionTime)}
            </div>
          </div>
          <div className="text-sm text-blue-600 mt-1">
            Started: {sessionStartTime.toLocaleTimeString()}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-3">
        {!currentSession ? (
          <button
            onClick={startPracticeSession}
            disabled={loading}
            className="w-full flex items-center justify-center px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-200 disabled:opacity-50 font-medium"
          >
            <Clock className="w-5 h-5 mr-2" />
            Start Practice Session
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => endPracticeSession('completed')}
              disabled={loading}
              className="flex items-center justify-center px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 font-medium"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Complete
            </button>
            <button
              onClick={() => endPracticeSession('attempted')}
              disabled={loading}
              className="flex items-center justify-center px-4 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 font-medium"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              End Session
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={toggleBookmark}
            disabled={loading}
            className={`flex items-center justify-center px-4 py-2 rounded-lg transition-colors disabled:opacity-50 font-medium ${
              progress?.status === 'bookmarked'
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Bookmark className="w-4 h-4 mr-2" />
            {progress?.status === 'bookmarked' ? 'Saved' : 'Save'}
          </button>

          <button
            onClick={() => setShowNotes(!showNotes)}
            className="flex items-center justify-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Notes
          </button>
        </div>
      </div>

      {/* Notes and Rating Section */}
      {showNotes && (
        <div className="space-y-4 border-t pt-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Difficulty Rating
            </label>
            <div className="flex justify-center space-x-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setDifficultyRating(star)}
                  className="p-1 hover:scale-110 transition-transform"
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes & Approach
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={4}
              placeholder="Write your approach, solution notes, or key insights..."
            />
          </div>

          <div className="flex space-x-2">
            <button
              onClick={saveNotes}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Save Notes
            </button>
            <button
              onClick={() => setShowNotes(false)}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Last Attempted */}
      {progress?.last_attempted && (
        <div className="text-xs text-gray-500 text-center pt-2 border-t">
          Last practiced: {new Date(progress.last_attempted).toLocaleDateString()}
        </div>
      )}
    </div>
  );
};

export default PracticeTracker;