import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, LogOut, Upload, Search, Shield, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const Header: React.FC = () => {
  const { user, userProfile, signOut, ensureUserProfile, profileLoading } = useAuth();
  const navigate = useNavigate();

  // Auto-refresh profile if missing
  React.useEffect(() => {
    if (user && !userProfile) {
      ensureUserProfile();
    }
  }, [user, userProfile, ensureUserProfile]);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const handleRefreshProfile = async () => {
    await ensureUserProfile();
  };

  return (
    <header className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <Search className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              InterviewPrep Hub
            </span>
          </Link>

          <nav className="hidden md:flex space-x-8">
            {user && (
              <Link to="/dashboard" className="text-gray-700 hover:text-blue-600 transition-colors">
                Dashboard
              </Link>
            )}
            <Link to="/practice" className="text-gray-700 hover:text-blue-600 transition-colors">
              Practice
            </Link>
            {user && userProfile?.role !== 'alumni' && (
              <Link to="/progress" className="text-gray-700 hover:text-blue-600 transition-colors">
                Progress
              </Link>
            )}
            <Link to="/about" className="text-gray-700 hover:text-blue-600 transition-colors">
              About
            </Link>
            {user && userProfile && (
              <>
                {userProfile?.role === 'alumni' && (
                  <Link to="/upload" className="text-gray-700 hover:text-blue-600 transition-colors flex items-center space-x-1">
                    <Upload className="w-4 h-4" />
                    <span>Upload</span>
                  </Link>
                )}
                {userProfile?.role === 'moderator' && (
                  <Link to="/moderation" className="text-gray-700 hover:text-blue-600 transition-colors flex items-center space-x-1">
                    <Shield className="w-4 h-4" />
                    <span>Moderation</span>
                  </Link>
                )}
              </>
            )}
          </nav>

          <div className="flex items-center space-x-4">
            {user ? (
              <div className="flex items-center space-x-3">
                {userProfile ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <User className="w-5 h-5 text-gray-600" />
                      <span className="text-sm font-medium text-gray-700">
                        {userProfile.full_name || user.email?.split('@')[0]}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        userProfile.role === 'alumni' ? 'bg-green-100 text-green-800' :
                        userProfile.role === 'moderator' ? 'bg-purple-100 text-purple-800' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {userProfile.role === 'alumni' ? 'Alumni' : 
                         userProfile.role === 'moderator' ? 'Moderator' : 'Student'}
                      </span>
                    </div>
                    
                    {/* Mobile Upload Button for Alumni */}
                    <div className="md:hidden">
                      {userProfile.role === 'alumni' && (
                        <Link
                          to="/upload"
                          className="p-2 text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors"
                          title="Upload Questions"
                        >
                          <Upload className="w-5 h-5" />
                        </Link>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500">Loading profile...</span>
                    <button
                      onClick={handleRefreshProfile}
                      disabled={profileLoading}
                      className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                      title="Refresh profile"
                    >
                      <RefreshCw className={`w-4 h-4 ${profileLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSignOut}
                  className="p-2 text-gray-600 hover:text-red-600 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="text-gray-700 hover:text-blue-600 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-200"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;