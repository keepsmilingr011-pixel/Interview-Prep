/*
  # Fix Question Approval Workflow

  1. Policy Updates
    - Ensure alumni can see their own questions regardless of status
    - Fix moderation policies for proper question approval
    - Add missing policies for complete workflow

  2. Workflow Clarification
    - Questions start as 'pending' status
    - Only 'approved' questions show in practice list
    - Alumni can see their own questions in all statuses
    - Moderators can approve/reject questions
*/

-- Drop and recreate policies to ensure they work correctly
DROP POLICY IF EXISTS "Anyone can read approved questions" ON questions;
DROP POLICY IF EXISTS "Authenticated users can insert questions" ON questions;
DROP POLICY IF EXISTS "Alumni can read own questions" ON questions;
DROP POLICY IF EXISTS "Users can read own questions" ON questions;
DROP POLICY IF EXISTS "Moderators can read all questions" ON questions;
DROP POLICY IF EXISTS "Moderators can update question status" ON questions;

-- Policy for everyone to read approved questions
CREATE POLICY "Anyone can read approved questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (status = 'approved');

-- Policy for users to read their own questions (any status)
CREATE POLICY "Users can read own questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = uploaded_by);

-- Policy for authenticated users to insert questions
CREATE POLICY "Authenticated users can insert questions"
  ON questions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = uploaded_by);

-- Policy for moderators to read all questions
CREATE POLICY "Moderators can read all questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() AND role = 'moderator'
    )
  );

-- Policy for moderators to update question status
CREATE POLICY "Moderators can update question status"
  ON questions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() AND role = 'moderator'
    )
  );

-- Add index for better performance on status queries
CREATE INDEX IF NOT EXISTS idx_questions_status_created ON questions(status, created_at DESC);

-- Function to get question counts by status (useful for admin dashboard)
CREATE OR REPLACE FUNCTION get_question_stats()
RETURNS TABLE(
  total_questions bigint,
  pending_questions bigint,
  approved_questions bigint,
  rejected_questions bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*) as total_questions,
    COUNT(*) FILTER (WHERE status = 'pending') as pending_questions,
    COUNT(*) FILTER (WHERE status = 'approved') as approved_questions,
    COUNT(*) FILTER (WHERE status = 'rejected') as rejected_questions
  FROM questions;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;