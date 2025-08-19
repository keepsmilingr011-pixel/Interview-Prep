import React, { useState, useEffect } from 'react';
import { Shield, CheckCircle, XCircle, Eye, FileText, Building, Calendar, User, Type } from 'lucide-react';
import { Question } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

const Moderation: React.FC = () => {
  const { user } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) {
      fetchPendingQuestions();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchPendingQuestions = async () => {
    if (!supabase) return;
    
    try {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setQuestions(data || []);
    } catch (error) {
      console.error('Error fetching pending questions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (questionId: string) => {
    if (!supabase) return;
    
    setActionLoading(questionId);
    try {
      const { error } = await supabase
        .from('questions')
        .update({ status: 'approved' })
        .eq('id', questionId);

      if (error) throw error;
      
      setQuestions(questions.filter(q => q.id !== questionId));
    } catch (error) {
      console.error('Error approving question:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (questionId: string) => {
    if (!supabase) return;
    
    setActionLoading(questionId);
    try {
      const { error } = await supabase
        .from('questions')
        .update({ status: 'rejected' })
        .eq('id', questionId);

      if (error) throw error;
      
      setQuestions(questions.filter(q => q.id !== questionId));
    } catch (error) {
      console.error('Error rejecting question:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handlePreview = async (question: Question) => {
    if (question.upload_type === 'text' && question.question_text) {
      // Display text questions in a new window
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        newWindow.document.write(`
          <html>
            <head>
              <title>${question.title}</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 20px; line-height: 1.6; }
                .header { border-bottom: 2px solid #eee; padding-bottom: 10px; margin-bottom: 20px; }
                .meta { color: #666; font-size: 14px; margin-bottom: 10px; }
                .content { white-space: pre-wrap; }
              </style>
            </head>
            <body>
              <div class="header">
                <h1>${question.title}</h1>
                <div class="meta">Company: ${question.company} | Year: ${question.year}</div>
                <div class="meta">Uploaded by: ${question.uploader_name}</div>
              </div>
              <div class="content">${question.question_text}</div>
            </body>
          </html>
        `);
        newWindow.document.close();
      }
      return;
    }
    
    if (!supabase || !question.file_url) return;
    
    try {
      const { data, error } = await supabase.storage
        .from('questions')
        .download(question.file_url);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      window.open(url, '_blank');
    } catch (error) {
      console.error('Error previewing file:', error);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full text-center">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <div className="text-yellow-600 mb-4">
              <Shield className="w-12 h-12 mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Database Not Connected
            </h3>
            <p className="text-gray-600">
              Please configure your Supabase connection to access moderation features.
            </p>
          </div>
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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Moderation Dashboard
          </h1>
          <p className="text-gray-600">
            Review and approve interview questions submitted by alumni
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center space-x-4 text-sm text-gray-600">
            <div className="flex items-center">
              <div className="w-4 h-4 bg-yellow-400 rounded-full mr-2"></div>
              <span>{questions.length} Pending Review</span>
            </div>
          </div>
        </div>

        {questions.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <CheckCircle className="w-12 h-12 mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              All caught up!
            </h3>
            <p className="text-gray-500">
              No pending questions to review at the moment.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {questions.map((question) => (
              <div key={question.id} className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {question.title}
                    </h3>
                    {question.description && (
                      <p className="text-gray-600 mb-4">
                        {question.description}
                      </p>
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
                  </div>
                  <div className="flex items-center space-x-2 ml-4">
                    <button
                      onClick={() => handlePreview(question)}
                      className={`p-2 hover:bg-blue-50 rounded-lg transition-colors ${
                        question.upload_type === 'text' 
                          ? 'text-green-600 hover:text-green-700' 
                          : 'text-blue-600 hover:text-blue-700'
                      }`}
                      title={question.upload_type === 'text' ? 'View Questions' : 'Preview PDF'}
                    >
                      {question.upload_type === 'text' ? <Type className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                    <button
                      onClick={() => handleApprove(question.id)}
                      disabled={actionLoading === question.id}
                      className="p-2 text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Approve"
                    >
                      <CheckCircle className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleReject(question.id)}
                      disabled={actionLoading === question.id}
                      className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Reject"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm text-gray-500 border-t pt-4">
                  <div className="flex items-center">
                    {question.upload_type === 'text' ? (
                      <>
                        <Type className="w-4 h-4 mr-2" />
                        Text Questions
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4 mr-2" />
                        {question.file_name}
                      </>
                    )}
                  </div>
                  <div>
                    Submitted {new Date(question.created_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Moderation;