export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'alumni' | 'moderator' | 'general';
  linkedin_profile?: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  title: string;
  description?: string;
  company: string;
  year: number;
  upload_type: 'text' | 'pdf';
  question_text?: string;
  file_url: string;
  file_name: string;
  uploaded_by: string;
  uploader_name: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
  tags?: string[];
}

export interface UserProgress {
  id: string;
  user_id: string;
  question_id: string;
  status: 'not_attempted' | 'attempted' | 'completed' | 'bookmarked';
  difficulty_rating?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
  time_spent?: number; // in minutes
  attempts: number;
  last_attempted: string;
  created_at: string;
  updated_at: string;
}

export interface PracticeSession {
  id: string;
  user_id: string;
  question_id: string;
  started_at: string;
  completed_at?: string;
  time_spent: number; // in seconds
  notes?: string;
  difficulty_rating?: 1 | 2 | 3 | 4 | 5;
}

export interface ModerationRequest {
  id: string;
  user_id: string;
  linkedin_profile: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
}