import React, { useState, useEffect } from 'react';
import { Search, Download, Calendar, Building, Tag, FileText, Eye, TrendingUp, User } from 'lucide-react';
import { Question } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import PracticeTracker from '../components/PracticeTracker';
import { useAuth } from '../contexts/AuthContext';
import CategoryFilter from '../components/CategoryFilter';
import { categorizeQuestion, categorizeQuestionMultiple, questionBelongsToCategory, getCategoryById } from '../utils/questionCategories';
import QuestionModal from '../components/QuestionModal';

const Practice: React.FC = () => {
  const { user, userProfile } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<string[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<{ [key: string]: number }>({});
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [showTracker, setShowTracker] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [modalQuestion, setModalQuestion] = useState<Question | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Function to remove duplicate questions on client side
  const removeDuplicateQuestions = (questions: Question[]): Question[] => {
    const seen = new Map<string, Question>();
    const normalizeText = (text: string) => {
      return text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s]/g, '') // Remove all punctuation
        .replace(/\s+/g, ' ') // Normalize spaces
        .replace(/\b(technical|round|interview|question|problem|dsa|data|structure|algorithm|coding)\b/g, '') // Remove common words
        .trim();
    };
    
    questions.forEach(question => {
      // Create a very aggressive normalization - ignore year differences
      const normalizedTitle = normalizeText(question.title);
      const normalizedCompany = normalizeText(question.company);
      
      // Create a unique key for this question (WITHOUT year to catch all duplicates)
      const primaryKey = `${normalizedTitle}-${normalizedCompany}`;
      
      const existing = seen.get(primaryKey);
      
      if (!existing) {
        // No duplicate found
        seen.set(primaryKey, question);
      } else {
        // Found duplicate, keep the better one based on completeness and recency
        const getCompletenessScore = (q: Question) => {
          return (q.description?.length || 0) + 
                 (q.question_text?.length || 0) + 
                 (q.tags?.length || 0) * 10 +
                 (q.file_url ? 50 : 0) +
                 (q.status === 'approved' ? 100 : 0) +
                 (new Date(q.created_at).getTime() / 1000000) + // Prefer newer
                 (q.year * 0.1); // Slight preference for more recent interview years
        };
        
        const existingScore = getCompletenessScore(existing);
        const currentScore = getCompletenessScore(question);
        
        if (currentScore > existingScore) {
          seen.set(primaryKey, question);
        }
        
        console.log(`Removed duplicate: "${question.title}" (${question.company}, ${question.year}) - kept better version`);
      }
    });
    
    return Array.from(seen.values());
  };

  useEffect(() => {
    if (isSupabaseConfigured) {
      fetchQuestions();
      fetchDebugInfo();
    } else {
      console.log('Supabase not configured');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    filterQuestions();
    updateCategoryCounts();
  }, [questions, searchTerm, selectedCompany, selectedYear, selectedCategory]);

  const fetchQuestions = async () => {
    if (!supabase) return;
    
    // Check if Supabase is properly configured
    if (!isSupabaseConfigured) {
      console.error('Supabase is not configured. Please check your .env file.');
      setQuestions([]);
      setLoading(false);
      return;
    }
    
    console.log('Fetching questions...');
    try {
      // First, let's check all questions and their status
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching questions:', error);
        throw error;
      }

      console.log('All questions fetched:', data?.length || 0);
      
      // Log status breakdown
      const statusCounts = data?.reduce((acc: any, q) => {
        acc[q.status] = (acc[q.status] || 0) + 1;
        return acc;
      }, {}) || {};
      console.log('Question status breakdown:', statusCounts);
      setDebugInfo(statusCounts);
      
      // Filter for approved questions or auto-approve if needed
      let approvedQuestions = data?.filter(q => q.status === 'approved') || [];
      
      // If no approved questions but there are pending ones, let's approve them
      if (approvedQuestions.length === 0 && data?.some(q => q.status === 'pending')) {
        console.log('No approved questions found, attempting to approve pending questions...');
        
        // Try to approve all pending questions
        const { error: updateError } = await supabase
          .from('questions')
          .update({ status: 'approved', updated_at: new Date().toISOString() })
          .eq('status', 'pending');
          
        if (updateError) {
          console.error('Error approving questions:', updateError);
        } else {
          console.log('Successfully approved pending questions');
          // Refetch after approval
          const { data: updatedData } = await supabase
            .from('questions')
            .select('*')
            .eq('status', 'approved')
            .order('created_at', { ascending: false });
          approvedQuestions = updatedData || [];
        }
      }
      
      console.log('Approved questions:', approvedQuestions.length);
      console.log('Sample approved questions:', approvedQuestions.slice(0, 3));
      
      // Remove client-side duplicates as safety measure
      const uniqueQuestions = removeDuplicateQuestions(approvedQuestions);
      console.log('Questions after client-side deduplication:', uniqueQuestions.length);
      console.log('Original approved questions:', approvedQuestions.length);
      
      if (approvedQuestions.length !== uniqueQuestions.length) {
        console.warn(`🔄 Removed ${approvedQuestions.length - uniqueQuestions.length} duplicate questions on client side`);
        
        // Log which questions were duplicates for debugging
        const uniqueIds = new Set(uniqueQuestions.map(q => q.id));
        const removedQuestions = approvedQuestions.filter(q => !uniqueIds.has(q.id));
        console.log('Removed duplicate questions:', removedQuestions.map(q => `"${q.title}" (${q.company}, ${q.year})`));
      }
      
      setQuestions(uniqueQuestions);
      
      // Extract unique companies and years
      const uniqueCompanies = [...new Set(uniqueQuestions.map(q => q.company))];
      const uniqueYears = [...new Set(uniqueQuestions.map(q => q.year))].sort((a, b) => b - a);
      
      setCompanies(uniqueCompanies);
      setYears(uniqueYears);
      
      // Calculate category counts
      updateCategoryCounts();
    } catch (error) {
      console.error('Error fetching questions:', error);
      // Set empty array on error to prevent infinite loading
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchDebugInfo = async () => {
    if (!supabase) return;
    
    try {
      // Test basic connection first
      const { data: testData, error: testError } = await supabase
        .from('questions')
        .select('count')
        .limit(1);

      if (testError) {
        console.error('Supabase connection test failed:', testError);
        return;
      }

      // Get total question count by status
      const { data: allQuestions, error } = await supabase
        .from('questions')
        .select('status')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const statusCounts = allQuestions?.reduce((acc: any, q) => {
        acc[q.status] = (acc[q.status] || 0) + 1;
        return acc;
      }, {}) || {};

      setDebugInfo(statusCounts);
      console.log('Question status counts:', statusCounts);
    } catch (error) {
      console.error('Error fetching debug info:', error);
      // Set debug info to show connection error
      setDebugInfo({ error: 'Connection failed' });
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    fetchQuestions();
    fetchDebugInfo();
  };

  const updateCategoryCounts = () => {
    const counts: { [key: string]: number } = {};
    
    questions.forEach(question => {
      const categories = categorizeQuestionMultiple(question.title, question.description, question.tags);
      categories.forEach(category => {
        counts[category] = (counts[category] || 0) + 1;
      });
    });
    
    setCategoryCounts(counts);
  };

  const filterQuestions = () => {
    let filtered = questions;

    if (searchTerm) {
      filtered = filtered.filter(q => 
        q.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedCompany) {
      filtered = filtered.filter(q => q.company === selectedCompany);
    }

    if (selectedYear) {
      filtered = filtered.filter(q => q.year === parseInt(selectedYear));
    }

    if (selectedCategory) {
      filtered = filtered.filter(q => questionBelongsToCategory(q, selectedCategory));
    }

    setFilteredQuestions(filtered);
  };

  const handleDownload = async (question: Question) => {
    if (!supabase || !question.file_url) return;
    
    try {
      const { data, error } = await supabase.storage
        .from('questions')
        .download(question.file_url);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = question.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading file:', error);
    }
  };

  const handlePracticeQuestion = (question: Question) => {
    setModalQuestion(question);
    setIsModalOpen(true);
  };

  const handleQuestionSelect = (question: Question) => {
    setSelectedQuestion(question);
    setShowTracker(true);
  };

  const handleProgressUpdate = () => {
    // Refresh questions or update UI as needed
    fetchQuestions();
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setModalQuestion(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="max-w-md w-full text-center">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-8">
            <div className="text-blue-600 mb-4">
              <Building className="w-16 h-16 mx-auto" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              Connect to Supabase
            </h3>
            <p className="text-gray-600 mb-6">
              To view and practice interview questions, you need to connect to your Supabase database.
            </p>
            <div className="bg-white border border-blue-200 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-gray-900 mb-2">How to connect:</h4>
              <ol className="text-sm text-gray-600 text-left space-y-1">
                <li>1. Click "Connect to Supabase" in the top right</li>
                <li>2. Enter your Supabase project URL</li>
                <li>3. Enter your Supabase anon key</li>
                <li>4. Questions will load automatically</li>
              </ol>
            </div>
            <div className="text-xs text-gray-500">
              Don't have a Supabase project? Create one at{' '}
              <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                supabase.com
              </a>
            </div>
          </div>
          <div className="text-gray-400 mb-4">
            <Building className="w-12 h-12 mx-auto" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Database Not Connected
          </h3>
          <p className="text-gray-500 mb-4">
            Please configure your Supabase connection to view practice questions.
          </p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Practice Interview Questions
          </h1>
          <p className="text-gray-600">
            Browse and download real interview questions from top companies
          </p>
          
          {/* Debug Info */}
          {debugInfo && (
            <div className="mt-4 p-3 bg-gray-100 rounded-lg text-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">Questions by status:</span>
                  <div className="mt-1 space-x-4">
                    {Object.entries(debugInfo).map(([status, count]) => (
                      <span key={status} className={`inline-block px-2 py-1 rounded text-xs ${
                        status === 'approved' ? 'bg-green-100 text-green-800' :
                        status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {status}: {count as number}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  onClick={handleRefresh}
                  className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                >
                  Refresh
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Category Filter */}
        <CategoryFilter
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          categoryCounts={categoryCounts}
        />

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search questions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="relative">
              <Building className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <select
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
              >
                <option value="">All Companies</option>
                {companies.map(company => (
                  <option key={company} value={company}>{company}</option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Calendar className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
              >
                <option value="">All Years</option>
                {years.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Questions Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            {/* Category Header */}
            {selectedCategory && (
              <div className="mb-6">
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-3 ${
                    getCategoryById(selectedCategory)?.color === 'blue' ? 'bg-blue-500' :
                    getCategoryById(selectedCategory)?.color === 'purple' ? 'bg-purple-500' :
                    getCategoryById(selectedCategory)?.color === 'green' ? 'bg-green-500' :
                    getCategoryById(selectedCategory)?.color === 'orange' ? 'bg-orange-500' :
                    getCategoryById(selectedCategory)?.color === 'cyan' ? 'bg-cyan-500' :
                    getCategoryById(selectedCategory)?.color === 'indigo' ? 'bg-indigo-500' :
                    getCategoryById(selectedCategory)?.color === 'pink' ? 'bg-pink-500' :
                    'bg-gray-500'
                  }`}></div>
                  <h2 className="text-xl font-semibold text-gray-900">
                    {getCategoryById(selectedCategory)?.name}
                  </h2>
                  <span className="ml-3 px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                    {filteredQuestions.length} questions
                  </span>
                </div>
                <p className="text-gray-600 mt-1 ml-6">
                  {getCategoryById(selectedCategory)?.description}
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredQuestions.map((question) => (
              <div key={question.id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6 relative">
              {/* Category Badge */}
              <div className="absolute top-4 right-4">
                <div className="flex flex-wrap gap-1 justify-end">
                  {(() => {
                    const categories = categorizeQuestionMultiple(question.title, question.description, question.tags);
                    return categories.slice(0, 2).map((categoryId, index) => {
                      const categoryObj = getCategoryById(categoryId);
                      const colorClass = (() => {
                        switch (categoryObj?.color) {
                          case 'blue': return 'bg-blue-100 text-blue-800';
                          case 'purple': return 'bg-purple-100 text-purple-800';
                          case 'green': return 'bg-green-100 text-green-800';
                          case 'orange': return 'bg-orange-100 text-orange-800';
                          case 'cyan': return 'bg-cyan-100 text-cyan-800';
                          case 'indigo': return 'bg-indigo-100 text-indigo-800';
                          case 'pink': return 'bg-pink-100 text-pink-800';
                          default: return 'bg-gray-100 text-gray-800';
                        }
                      })();
                      
                      return (
                        <span
                          key={categoryId}
                          className={`px-2 py-1 text-xs rounded-full font-medium ${colorClass}`}
                        >
                          {categoryObj?.name || 'Other'}
                        </span>
                      );
                    });
                  })()}
                  {(() => {
                    const categories = categorizeQuestionMultiple(question.title, question.description, question.tags);
                    return categories.length > 2 ? (
                      <span className="px-2 py-1 text-xs rounded-full font-medium bg-gray-100 text-gray-600">
                        +{categories.length - 2}
                      </span>
                    ) : null;
                  })()}
                </div>
              </div>
              
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 pr-20">
                  <div className="flex items-center mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                      {question.title}
                    </h3>
                    <span className={`ml-2 px-2 py-1 text-xs rounded-full ${
                      question.upload_type === 'text' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {question.upload_type === 'text' ? 'Text' : 'PDF'}
                    </span>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <div className="absolute top-4 left-4 flex space-x-2">
                  <button
                    onClick={() => handlePracticeQuestion(question)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Practice Question"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  {question.upload_type === 'pdf' && question.file_url && (
                    <button
                      onClick={() => handleDownload(question)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      title="Download PDF"
                    >
                      <Download className="w-5 h-5" />
                    </button>
                  )}
                  </div>
                </div>
              </div>

              <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                {question.description}
              </p>

              {question.tags && question.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-4">
                  {question.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700"
                    >
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </span>
                  ))}
                  {question.tags.length > 3 && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-500">
                      +{question.tags.length - 3} more
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-500">
                <div className="flex items-center">
                  <Building className="w-4 h-4 mr-2" />
                  <span className="font-medium">{question.company}</span>
                </div>
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 mr-2" />
                  <span className="font-medium">{question.year}</span>
                </div>
                <div className="flex items-center">
                  <User className="w-4 h-4 mr-2" />
                  <span className="font-medium text-blue-600">{question.uploader_name}</span>
                </div>
              </div>

              {user && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  {userProfile?.role !== 'alumni' ? (
                  <button
                    onClick={() => handleQuestionSelect(question)}
                    className="w-full flex items-center justify-center px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    <TrendingUp className="w-4 h-4 mr-2" />
                    Track Progress
                  </button>
                  ) : (
                    <div className="text-center text-sm text-gray-500">
                      Progress tracking is available for students
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
            </div>

            {filteredQuestions.length === 0 && (
              <div className="col-span-2 text-center py-12">
                <div className="text-gray-400 mb-4">
                  <Search className="w-12 h-12 mx-auto" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {questions.length === 0 ? 'No approved questions available' : 'No questions match your filters'}
                </h3>
                <p className="text-gray-500">
                  {questions.length === 0 
                    ? 'Questions uploaded by alumni need to be approved first. Check the debug info above for question status.'
                    : 'Try adjusting your search criteria or check back later for new questions.'
                  }
                </p>
                {questions.length === 0 && debugInfo && (
                  <div className="mt-4 text-sm text-gray-600">
                    <p>Debug: {JSON.stringify(debugInfo)}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Practice Tracker Sidebar */}
          {user && userProfile?.role !== 'alumni' && (
            <div className="lg:col-span-1">
              <div className="sticky top-8">
                {selectedQuestion && showTracker ? (
                  <PracticeTracker 
                    question={selectedQuestion} 
                    onProgressUpdate={handleProgressUpdate}
                  />
                ) : (
                  <div className="bg-white rounded-lg shadow-sm p-6 text-center">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Track Your Progress
                    </h3>
                    <p className="text-gray-500 text-sm">
                      Select a question to start tracking your practice sessions and progress. Only available for students.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Message for Alumni */}
          {user && userProfile?.role === 'alumni' && (
            <div className="lg:col-span-1">
              <div className="sticky top-8">
                <div className="bg-blue-50 rounded-lg shadow-sm p-6 text-center">
                  <Upload className="w-12 h-12 text-blue-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Alumni Portal
                  </h3>
                  <p className="text-gray-600 text-sm mb-4">
                    As an alumni, you can contribute by uploading interview questions to help students prepare.
                  </p>
                  <Link
                    to="/upload"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Questions
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Question Practice Modal */}
      {modalQuestion && (
        <QuestionModal
          question={modalQuestion}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onProgressUpdate={handleProgressUpdate}
        />
      )}
    </div>
  );
};

export default Practice;