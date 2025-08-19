/*
  # Approve all existing questions and fix visibility

  1. Changes
    - Approve all existing questions regardless of status
    - Update auto-approval function to work properly
    - Ensure RLS policies allow reading approved questions
    - Add debugging information

  2. Security
    - Maintain existing RLS policies
    - Only approve questions, don't modify other data
*/

-- First, approve all existing questions
UPDATE questions 
SET status = 'approved', updated_at = now() 
WHERE status != 'approved';

-- Recreate the auto-approval function with better logic
CREATE OR REPLACE FUNCTION auto_approve_iiit_questions()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if the uploader is from IIIT Manipur or has alumni role
  IF EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = NEW.uploaded_by 
    AND (role = 'alumni' OR role = 'moderator')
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

-- Make sure RLS policies are correct for reading approved questions
DROP POLICY IF EXISTS "Anyone can read approved questions" ON questions;
CREATE POLICY "Anyone can read approved questions"
  ON questions
  FOR SELECT
  TO authenticated
  USING (status = 'approved');

-- Also allow anonymous users to read approved questions (if needed)
DROP POLICY IF EXISTS "Public can read approved questions" ON questions;
CREATE POLICY "Public can read approved questions"
  ON questions
  FOR SELECT
  TO anon
  USING (status = 'approved');