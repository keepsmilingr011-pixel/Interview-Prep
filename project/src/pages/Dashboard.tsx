import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  User, 
  BookOpen, 
  TrendingUp, 
  Clock, 
  Target, 
  CheckCircle, 
  Star, 
  Calendar,
  Building,
  Upload,
  BarChart3,
  Award,
  Bookmark,
  RotateCcw,
  ArrowRight,
  Activity,
  Users,
  FileText
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Question, UserProgress, PracticeSession } from '../types';

interface DashboardStats {
  totalQuestions: number;
  completedQuestions: number;
  attemptedQuestions: number;
  bookmarkedQuestions: number;
  totalTimeSpent: number;
  averageSessionTime: number;
  currentStreak: number;
  totalSessions: number;
}

interface RecentActivity {
  id: string;
  type: 'completed' | 'attempted' | 'bookmarked';
  question: Question;
  timestamp: string;
  timeSpent?: number;
}

const Dashboard: React.FC = () => {
  const { user, userProfile } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalQuestions: 0,
    completedQuestions: 0,
    attemptedQuestions: 0,
    bookmarkedQuestions: 0,
    totalTimeSpent: 0,
    averageSessionTime: 0,
    currentStreak: 0,
    totalSessions: 0
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [topCompanies, setTopCompanies] = useState<{ company: string; count: number; completed: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [weeklyProgress, setWeeklyProgress] = useState<{ day: string; sessions: number }[]>([]);

  useEffect(() => {
    if (user && isSupabaseConfigured) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    if (!supabase || !user) return;

    try {
      setLoading(true);

      // Fetch user progress
      const { data: progressData, error: progressError } = await supabase
        .from('user_progress')
        .select(`
          *,
          questions (
            id,
            title,
            company,
            year,
            created_at
          )
        `)
        .eq('user_id', user.id);

      if (progressError) throw progressError;

      // Fetch practice sessions
      const { data: sessionsData, error: sessionsError } = await supabase
        .from('practice_sessions')
        .select(`
          *,
          questions (
            id,
            title,
            company,
            year
          )
        `)
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(10);

      if (sessionsError) throw sessionsError;

      // Calculate stats
      const totalQuestions = progressData?.length || 0;
      const completedQuestions = progressData?.filter(p => p.status === 'completed').length || 0;
      const attemptedQuestions = progressData?.filter(p => p.status === 'attempted').length || 0;
      const bookmarkedQuestions = progressData?.filter(p => p.status === 'bookmarked').length || 0;
      const totalTimeSpent = progressData?.reduce((sum, p) => sum + (p.time_spent || 0), 0) || 0;
      const totalSessions = sessionsData?.length || 0;
      const averageSessionTime = totalSessions > 0 
        ? Math.round(sessionsData.reduce((sum, s) => sum + (s.time_spent || 0), 0) / totalSessions / 60)
        : 0;

      setStats({
        totalQuestions,
        completedQuestions,
        attemptedQuestions,
        bookmarkedQuestions,
        totalTimeSpent,
        averageSessionTime,
        currentStreak: calculateStreak(sessionsData || []),
        totalSessions
      });

      // Process recent activity
      const activity: RecentActivity[] = [];
      
      // Add from progress data
      progressData?.forEach(progress => {
        if (progress.questions && progress.last_attempted) {
          activity.push({
            id: progress.id,
            type: progress.status as 'completed' | 'attempted' | 'bookmarked',
            question: progress.questions as Question,
            timestamp: progress.last_attempted,
            timeSpent: progress.time_spent
          });
        }
      });

      // Sort by timestamp and take recent 5
      activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setRecentActivity(activity.slice(0, 5));

      // Calculate company progress
      const companyStats: { [key: string]: { total: number; completed: number } } = {};
      progressData?.forEach(progress => {
        if (progress.questions) {
          const company = (progress.questions as any).company;
          if (!companyStats[company]) {
            companyStats[company] = { total: 0, completed: 0 };
          }
          companyStats[company].total++;
          if (progress.status === 'completed') {
            companyStats[company].completed++;
          }
        }
      });

      const topCompaniesData = Object.entries(companyStats)
        .map(([company, stats]) => ({
          company,
          count: stats.total,
          completed: stats.completed
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      setTopCompanies(topCompaniesData);

      // Calculate weekly progress
      const weeklyData = calculateWeeklyProgress(sessionsData || []);
      setWeeklyProgress(weeklyData);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStreak = (sessions: PracticeSession[]): number => {
    if (!sessions.length) return 0;
    
    const today = new Date();
    let streak = 0;
    let currentDate = new Date(today);
    
    // Group sessions by date
    const sessionsByDate = sessions.reduce((acc, session) => {
      const date = new Date(session.started_at).toDateString();
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });
    
    // Count consecutive days with sessions
    while (sessionsByDate[currentDate.toDateString()]) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    }
    
    return streak;
  };

  const calculateWeeklyProgress = (sessions: PracticeSession[]) => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekData = days.map(day => ({ day, sessions: 0 }));
    
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    sessions.forEach(session => {
      const sessionDate = new Date(session.started_at);
      if (sessionDate >= oneWeekAgo) {
        const dayIndex = (sessionDate.getDay() + 6) % 7; // Convert Sunday=0 to Monday=0
        weekData[dayIndex].sessions++;
      }
    });
    
    return weekData;
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const getMotivationalMessage = () => {
    const { completedQuestions, totalQuestions } = stats;
    if (totalQuestions === 0) {
      return "Start your interview preparation journey today!";
    }
    if (completedQuestions === 0) {
      return "You've bookmarked some questions. Time to start practicing!";
    }
    if (completedQuestions < 5) {
      return "Great start! Keep building your momentum.";
    }
    if (completedQuestions < 20) {
      return "You're making excellent progress! Keep it up.";
    }
    return "Outstanding work! You're well-prepared for interviews.";
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Login Required</h3>
          <p className="text-gray-500 mb-4">Please log in to view your dashboard.</p>
          <Link
            to="/login"
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  // Show different dashboard for alumni
  if (userProfile?.role === 'alumni') {
    return (
      <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {getGreeting()}, {userProfile?.full_name || user.email?.split('@')[0]}!
            </h1>
            <p className="text-gray-600">Welcome to the Alumni Portal</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <Upload className="w-16 h-16 text-blue-600 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              Share Your Interview Experience
            </h2>
            <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
              Help current students by sharing the interview questions you encountered. 
              Your contributions will help the next generation of students prepare better for their interviews.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/upload"
                className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-8 py-3 rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-200 font-medium"
              >
                Upload Interview Questions
              </Link>
              <Link
                to="/practice"
                className="border border-gray-300 text-gray-700 px-8 py-3 rounded-lg hover:bg-gray-50 transition-all duration-200 font-medium"
              >
                Browse Questions
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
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

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {getGreeting()}, {userProfile?.full_name || user.email?.split('@')[0]}!
          </h1>
          <p className="text-gray-600">{getMotivationalMessage()}</p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Questions Practiced</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalQuestions}</p>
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
                <p className="text-2xl font-bold text-gray-900">{stats.completedQuestions}</p>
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
                <p className="text-2xl font-bold text-gray-900">{stats.totalTimeSpent}m</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Activity className="w-6 h-6 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Current Streak</p>
                <p className="text-2xl font-bold text-gray-900">{stats.currentStreak} days</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Weekly Progress Chart */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">This Week's Activity</h3>
              <div className="flex items-end justify-between h-32 space-x-2">
                {weeklyProgress.map((day, index) => (
                  <div key={day.day} className="flex flex-col items-center flex-1">
                    <div
                      className="w-full bg-blue-500 rounded-t transition-all duration-300 hover:bg-blue-600"
                      style={{
                        height: `${Math.max((day.sessions / Math.max(...weeklyProgress.map(d => d.sessions), 1)) * 100, 4)}%`,
                        minHeight: day.sessions > 0 ? '8px' : '4px'
                      }}
                    ></div>
                    <span className="text-xs text-gray-500 mt-2">{day.day}</span>
                    <span className="text-xs font-medium text-gray-700">{day.sessions}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Progress by Company */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Progress by Company</h3>
              <div className="space-y-4">
                {topCompanies.map((company) => (
                  <div key={company.company} className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900">{company.company}</span>
                        <span className="text-sm text-gray-500">
                          {company.completed}/{company.count} ({Math.round((company.completed / company.count) * 100)}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${(company.completed / company.count) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))}
                {topCompanies.length === 0 && (
                  <p className="text-gray-500 text-center py-4">
                    Start practicing questions to see your progress by company
                  </p>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Link
                  to="/practice"
                  className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <BookOpen className="w-8 h-8 text-blue-600 mr-4" />
                  <div>
                    <h4 className="font-medium text-gray-900">Practice Questions</h4>
                    <p className="text-sm text-gray-500">Browse and solve interview questions</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
                </Link>

                <Link
                  to="/progress"
                  className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <TrendingUp className="w-8 h-8 text-green-600 mr-4" />
                  <div>
                    <h4 className="font-medium text-gray-900">View Progress</h4>
                    <p className="text-sm text-gray-500">Track your detailed progress</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
                </Link>

                {userProfile?.role === 'alumni' && (
                  <Link
                    to="/upload"
                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <Upload className="w-8 h-8 text-purple-600 mr-4" />
                    <div>
                      <h4 className="font-medium text-gray-900">Upload Questions</h4>
                      <p className="text-sm text-gray-500">Share your interview experience</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
                  </Link>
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
                    <div className={`p-1 rounded ${
                      activity.type === 'completed' ? 'bg-green-100' :
                      activity.type === 'attempted' ? 'bg-yellow-100' :
                      'bg-blue-100'
                    }`}>
                      {activity.type === 'completed' && <CheckCircle className="w-4 h-4 text-green-600" />}
                      {activity.type === 'attempted' && <RotateCcw className="w-4 h-4 text-yellow-600" />}
                      {activity.type === 'bookmarked' && <Bookmark className="w-4 h-4 text-blue-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {activity.question.title}
                      </p>
                      <p className="text-xs text-gray-500">
                        {activity.question.company} • {new Date(activity.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
                {recentActivity.length === 0 && (
                  <p className="text-gray-500 text-center py-4 text-sm">
                    No recent activity
                  </p>
                )}
              </div>
            </div>

            {/* Achievement Badge */}
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
              <div className="flex items-center mb-4">
                <Award className="w-8 h-8 mr-3" />
                <h3 className="text-lg font-semibold">Achievement</h3>
              </div>
              <div className="text-center">
                {stats.completedQuestions >= 50 ? (
                  <>
                    <div className="text-3xl font-bold mb-2">🏆</div>
                    <p className="font-medium">Interview Master</p>
                    <p className="text-sm opacity-90">Completed 50+ questions</p>
                  </>
                ) : stats.completedQuestions >= 20 ? (
                  <>
                    <div className="text-3xl font-bold mb-2">🥇</div>
                    <p className="font-medium">Problem Solver</p>
                    <p className="text-sm opacity-90">Completed 20+ questions</p>
                  </>
                ) : stats.completedQuestions >= 5 ? (
                  <>
                    <div className="text-3xl font-bold mb-2">🥈</div>
                    <p className="font-medium">Getting Started</p>
                    <p className="text-sm opacity-90">Completed 5+ questions</p>
                  </>
                ) : (
                  <>
                    <div className="text-3xl font-bold mb-2">🌟</div>
                    <p className="font-medium">Beginner</p>
                    <p className="text-sm opacity-90">Start your journey!</p>
                  </>
                )}
              </div>
            </div>

            {/* Profile Summary */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Profile</h3>
              <div className="space-y-3">
                <div className="flex items-center">
                  <User className="w-5 h-5 text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {userProfile?.full_name || 'User'}
                    </p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                </div>
                <div className="flex items-center">
                  <Users className="w-5 h-5 text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm font-medium text-gray-900 capitalize">
                      {userProfile?.role || 'General User'}
                    </p>
                    <p className="text-xs text-gray-500">Account Type</p>
                  </div>
                </div>
                <div className="flex items-center">
                  <Calendar className="w-5 h-5 text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {new Date(userProfile?.created_at || user.created_at).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500">Member Since</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;