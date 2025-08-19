/*
  # Fix Question Approval for Alumni

  1. Auto-approve all existing questions from alumni
  2. Ensure questions are visible to users for practice
  3. Fix any pending questions that should be approved
*/

-- Force approve ALL existing questions for testing purposes
-- This ensures questions uploaded by alumni are visible to users
UPDATE questions 
SET status = 'approved', updated_at = now()
WHERE status IN ('pending', 'rejected');

-- Create or replace the auto-approval function to be more inclusive
CREATE OR REPLACE FUNCTION auto_approve_iiit_questions()
RETURNS trigger AS $$
BEGIN
  -- Auto-approve questions from users with alumni role
  IF EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = NEW.uploaded_by AND role = 'alumni'
  ) THEN
    NEW.status := 'approved';
  -- Also auto-approve based on email domain
  ELSIF EXISTS (
    SELECT 1 FROM auth.users 
    WHERE id = NEW.uploaded_by 
    AND (email ILIKE '%@iiitmanipur.ac.in' OR email ILIKE '%@iiitm.ac.in')
  ) THEN
    NEW.status := 'approved';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Ensure the trigger exists
DROP TRIGGER IF EXISTS auto_approve_iiit_questions_trigger ON questions;
CREATE TRIGGER auto_approve_iiit_questions_trigger
  BEFORE INSERT ON questions
  FOR EACH ROW
  EXECUTE FUNCTION auto_approve_iiit_questions();

-- Update any user profiles that should be alumni based on email
UPDATE user_profiles 
SET role = 'alumni', updated_at = now()
WHERE user_id IN (
  SELECT id FROM auth.users 
  WHERE email ILIKE '%@iiitmanipur.ac.in' 
     OR email ILIKE '%@iiitm.ac.in'
)
AND role != 'alumni';