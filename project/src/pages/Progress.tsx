import React, { useState, useEffect } from 'react';
import { TrendingUp, Clock, Target, BookOpen, Star, Calendar, Filter, CheckCircle, RotateCcw, Bookmark, Award, BarChart3, Users, Building } from 'lucide-react';
import { UserProgress, Question, PracticeSession } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

const Progress: React.FC = () => {
  const { user, userProfile } = useAuth();
  const [progressData, setProgressData] = useState<UserProgress[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'completed' | 'attempted' | 'bookmarked'>('all');
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'all'>('month');

  useEffect(() => {
    if (user && isSupabaseConfigured) {
      fetchProgressData();
    }
  }, [user, timeRange]);

  const fetchProgressData = async () => {
    if (!supabase || !user) return;

    try {
      setLoading(true);

      // Fetch user progress
      const { data: progressData, error: progressError } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (progressError) throw progressError;

      // Fetch questions for progress items
      const questionIds = progressData?.map(p => p.question_id) || [];
      if (questionIds.length > 0) {
        const { data: questionsData, error: questionsError } = await supabase
          .from('questions')
          .select('*')
          .in('id', questionIds);

        if (questionsError) throw questionsError;
        setQuestions(questionsData || []);
      }

      // Fetch practice sessions
      let sessionQuery = supabase
        .from('practice_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false });

      if (timeRange !== 'all') {
        const daysBack = timeRange === 'week' ? 7 : 30;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysBack);
        sessionQuery = sessionQuery.gte('started_at', cutoffDate.toISOString());
      }

      const { data: sessionsData, error: sessionsError } = await sessionQuery;
      if (sessionsError) throw sessionsError;

      setProgressData(progressData || []);
      setSessions(sessionsData || []);
    } catch (error) {
      console.error('Error fetching progress data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredProgress = () => {
    if (filter === 'all') return progressData;
    return progressData.filter(p => p.status === filter);
  };

  const getStats = () => {
    const total = progressData.length;
    const completed = progressData.filter(p => p.status === 'completed').length;
    const attempted = progressData.filter(p => p.status === 'attempted').length;
    const bookmarked = progressData.filter(p => p.status === 'bookmarked').length;
    const totalTime = progressData.reduce((sum, p) => sum + (p.time_spent || 0), 0);
    const totalSessions = sessions.length;
    const avgSessionTime = totalSessions > 0 ? sessions.reduce((sum, s) => sum + s.time_spent, 0) / totalSessions / 60 : 0;

    return {
      total,
      completed,
      attempted,
      bookmarked,
      totalTime,
      totalSessions,
      avgSessionTime: Math.round(avgSessionTime)
    };
  };

  const getRecentActivity = () => {
    return sessions.slice(0, 10).map(session => {
      const question = questions.find(q => q.id === session.question_id);
      return { ...session, question };
    });
  };

  const getProgressByCompany = () => {
    const companyStats: { [key: string]: { total: number; completed: number } } = {};
    
    progressData.forEach(progress => {
      const question = questions.find(q => q.id === progress.question_id);
      if (question) {
        if (!companyStats[question.company]) {
          companyStats[question.company] = { total: 0, completed: 0 };
        }
        companyStats[question.company].total++;
        if (progress.status === 'completed') {
          companyStats[question.company].completed++;
        }
      }
    });

    return Object.entries(companyStats)
      .map(([company, stats]) => ({
        company,
        ...stats,
        percentage: Math.round((stats.completed / stats.total) * 100)
      }))
      .sort((a, b) => b.percentage - a.percentage);
  };

  const getWeeklyProgress = () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekData = days.map(day => ({ day, sessions: 0, timeSpent: 0 }));
    
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    sessions.forEach(session => {
      const sessionDate = new Date(session.started_at);
      if (sessionDate >= oneWeekAgo) {
        const dayIndex = (sessionDate.getDay() + 6) % 7; // Convert Sunday=0 to Monday=0
        weekData[dayIndex].sessions++;
        weekData[dayIndex].timeSpent += Math.round(session.time_spent / 60);
      }
    });
    
    return weekData;
  };

  const getAchievementLevel = (completedCount: number) => {
    if (completedCount >= 50) return { level: 'Master', icon: '🏆', color: 'text-yellow-600' };
    if (completedCount >= 20) return { level: 'Expert', icon: '🥇', color: 'text-blue-600' };
    if (completedCount >= 10) return { level: 'Intermediate', icon: '🥈', color: 'text-green-600' };
    if (completedCount >= 5) return { level: 'Beginner', icon: '🥉', color: 'text-orange-600' };
    return { level: 'Starter', icon: '🌟', color: 'text-gray-600' };
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Login Required</h3>
          <p className="text-gray-500">Please log in to view your progress.</p>
        </div>
      </div>
    );
  }

  // Redirect alumni to their appropriate page
  if (userProfile?.role === 'alumni') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <Upload className="w-12 h-12 text-blue-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Alumni Portal</h3>
          <p className="text-gray-600 mb-6">
            Progress tracking is designed for students who are practicing interview questions. 
            As an alumni, you can contribute by uploading questions.
          </p>
          <Link
            to="/upload"
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Upload Questions
          </Link>
        </div>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Database Not Connected</h3>
          <p className="text-gray-500">Please configure your database connection.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const stats = getStats();
  const recentActivity = getRecentActivity();
  const companyProgress = getProgressByCompany();
  const filteredProgress = getFilteredProgress();
  const weeklyProgress = getWeeklyProgress();
  const achievement = getAchievementLevel(stats.completed);

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Your Progress</h1>
              <p className="text-gray-600">Track your interview preparation journey</p>
            </div>
            <div className={`flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 ${achievement.color}`}>
              <span className="text-2xl mr-2">{achievement.icon}</span>
              <div>
                <div className="font-semibold">{achievement.level}</div>
                <div className="text-sm opacity-75">{stats.completed} completed</div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Questions</p>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-gray-900">{stats.completed}</p>
                <p className="text-xs text-gray-500">
                  {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}% completion rate
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Clock className="w-6 h-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Time Spent</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalTime}m</p>
                <p className="text-xs text-gray-500">
                  Avg: {stats.avgSessionTime}m per session
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-orange-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Sessions</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalSessions}</p>
                <p className="text-xs text-gray-500">
                  {stats.bookmarked} bookmarked
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Weekly Activity Chart */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Weekly Activity</h3>
                <select
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value as any)}
                  className="text-sm border border-gray-300 rounded-lg px-3 py-1"
                >
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="all">All Time</option>
                </select>
              </div>
              <div className="flex items-end justify-between h-40 space-x-2">
                {weeklyProgress.map((day, index) => (
                  <div key={day.day} className="flex flex-col items-center flex-1">
                    <div className="flex flex-col items-center mb-2">
                      <div
                        className="w-full bg-blue-500 rounded-t transition-all duration-300 hover:bg-blue-600 relative group"
                        style={{
                          height: `${Math.max((day.sessions / Math.max(...weeklyProgress.map(d => d.sessions), 1)) * 120, 4)}px`,
                          minHeight: day.sessions > 0 ? '8px' : '4px'
                        }}
                      >
                        <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                          {day.sessions} sessions<br/>{day.timeSpent}m total
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500 mb-1">{day.day}</span>
                    <span className="text-xs font-medium text-gray-700">{day.sessions}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Progress by Company */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Progress by Company</h3>
              <div className="space-y-4">
                {companyProgress.slice(0, 8).map((company) => (
                  <div key={company.company} className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900 flex items-center">
                          <Building className="w-4 h-4 mr-2 text-gray-400" />
                          {company.company}
                        </span>
                        <span className="text-sm text-gray-500">
                          {company.completed}/{company.total} ({company.percentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${company.percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))}
                {companyProgress.length === 0 && (
                  <p className="text-gray-500 text-center py-4">
                    Start practicing questions to see your progress by company
                  </p>
                )}
              </div>
            </div>

            {/* Detailed Progress */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Question Progress</h3>
                <div className="flex space-x-2">
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value as any)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="all">All Questions ({progressData.length})</option>
                    <option value="completed">Completed ({stats.completed})</option>
                    <option value="attempted">Attempted ({stats.attempted})</option>
                    <option value="bookmarked">Bookmarked ({stats.bookmarked})</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                {filteredProgress.map((progress) => {
                  const question = questions.find(q => q.id === progress.question_id);
                  if (!question) return null;

                  return (
                    <div key={progress.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 mb-1">{question.title}</h4>
                          <div className="flex items-center space-x-4 text-sm text-gray-500 mb-2">
                            <span className="flex items-center">
                              <Building className="w-4 h-4 mr-1" />
                              {question.company}
                            </span>
                            <span className="flex items-center">
                              <Calendar className="w-4 h-4 mr-1" />
                              {question.year}
                            </span>
                            <span className="flex items-center">
                              <RotateCcw className="w-4 h-4 mr-1" />
                              {progress.attempts} attempts
                            </span>
                            <span className="flex items-center">
                              <Clock className="w-4 h-4 mr-1" />
                              {progress.time_spent || 0}m spent
                            </span>
                          </div>
                          {progress.notes && (
                            <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded">{progress.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center space-x-3 ml-4">
                          {progress.difficulty_rating && (
                            <div className="flex">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= progress.difficulty_rating!
                                      ? 'text-yellow-400 fill-current'
                                      : 'text-gray-300'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                          <div className={`flex items-center px-3 py-1 rounded-full text-xs font-medium ${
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
                      </div>
                    </div>
                  );
                })}

                {filteredProgress.length === 0 && (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      {filter === 'all' ? 'No Progress Yet' : `No ${filter.replace('_', ' ')} Questions`}
                    </h3>
                    <p className="text-gray-500">
                      {filter === 'all' 
                        ? 'Start practicing questions to track your progress!' 
                        : `You haven't ${filter.replace('_', ' ')} any questions yet.`
                      }
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Recent Activity */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3">
                    <div className="p-1 bg-blue-100 rounded">
                      <BookOpen className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {activity.question?.title || 'Unknown Question'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {Math.round(activity.time_spent / 60)}m • {new Date(activity.started_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
                {recentActivity.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-4">
                    No recent activity
                  </p>
                )}
              </div>
            </div>

            {/* Achievement Progress */}
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
              <div className="flex items-center mb-4">
                <Award className="w-8 h-8 mr-3" />
                <h3 className="text-lg font-semibold">Achievement Progress</h3>
              </div>
              <div className="text-center">
                <div className="text-4xl mb-2">{achievement.icon}</div>
                <p className="font-medium text-lg">{achievement.level}</p>
                <p className="text-sm opacity-90 mb-4">{stats.completed} questions completed</p>
                
                {/* Progress to next level */}
                {stats.completed < 50 && (
                  <div>
                    <div className="bg-white bg-opacity-20 rounded-full h-2 mb-2">
                      <div 
                        className="bg-white rounded-full h-2 transition-all duration-500"
                        style={{ 
                          width: `${Math.min((stats.completed / (
                            stats.completed < 5 ? 5 :
                            stats.completed < 10 ? 10 :
                            stats.completed < 20 ? 20 : 50
                          )) * 100, 100)}%` 
                        }}
                      ></div>
                    </div>
                    <p className="text-xs opacity-75">
                      {(stats.completed < 5 ? 5 - stats.completed :
                        stats.completed < 10 ? 10 - stats.completed :
                        stats.completed < 20 ? 20 - stats.completed : 50 - stats.completed)} more to next level
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Success Rate</span>
                  <span className="font-medium">
                    {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Avg. Session Time</span>
                  <span className="font-medium">{stats.avgSessionTime}m</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Companies Practiced</span>
                  <span className="font-medium">{companyProgress.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">This Week</span>
                  <span className="font-medium">
                    {weeklyProgress.reduce((sum, day) => sum + day.sessions, 0)} sessions
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Progress;