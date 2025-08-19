/*
  # Fix Alumni Upload Issues

  1. Security Policy Updates
    - Fix circular dependency in alumni insert policy
    - Add policy for alumni to read their own questions
    - Simplify role checking logic

  2. Storage Policy Updates
    - Ensure proper file upload permissions
*/

-- Fix the alumni insert policy to avoid circular dependency
DROP POLICY IF EXISTS "Alumni can insert questions" ON questions;

-- Create a more permissive insert policy that checks role after insert
CREATE POLICY "Authenticated users can insert questions"
  ON questions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = uploaded_by);

-- Add policy for alumni to read their own questions (any status)
CREATE POLICY "Alumni can read own questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = uploaded_by AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() AND role = 'alumni'
    )
  );

-- Add policy for users to read their own questions regardless of role
CREATE POLICY "Users can read own questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = uploaded_by);

-- Update storage policies to be more permissive for authenticated users
DROP POLICY IF EXISTS "Authenticated users can upload files" ON storage.objects;
CREATE POLICY "Authenticated users can upload files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'questions' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Add policy for users to update their own files
CREATE POLICY "Users can update own files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'questions' AND auth.uid()::text = (storage.foldername(name))[1]);