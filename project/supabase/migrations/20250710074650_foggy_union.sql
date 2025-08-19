/*
  # Auto-approve questions from IIIT Manipur alumni

  1. Function to check if user has IIIT Manipur email
  2. Function to auto-approve questions from verified alumni
  3. Trigger to automatically approve questions on insert
  4. Update existing pending questions from IIIT alumni
*/

-- Function to check if a user has IIIT Manipur email
CREATE OR REPLACE FUNCTION is_iiit_manipur_alumni(user_id uuid)
RETURNS boolean AS $$
DECLARE
  user_email text;
BEGIN
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = user_id;
  
  RETURN user_email ILIKE '%@iiitmanipur.ac.in' OR user_email ILIKE '%@iiitm.ac.in';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to auto-approve questions from IIIT alumni
CREATE OR REPLACE FUNCTION auto_approve_iiit_questions()
RETURNS trigger AS $$
BEGIN
  -- Check if the uploader is from IIIT Manipur
  IF is_iiit_manipur_alumni(NEW.uploaded_by) THEN
    NEW.status := 'approved';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-approve on insert
DROP TRIGGER IF EXISTS auto_approve_iiit_questions_trigger ON questions;
CREATE TRIGGER auto_approve_iiit_questions_trigger
  BEFORE INSERT ON questions
  FOR EACH ROW
  EXECUTE FUNCTION auto_approve_iiit_questions();

-- Update existing pending questions from IIIT alumni to approved
UPDATE questions 
SET status = 'approved', updated_at = now()
WHERE status = 'pending' 
  AND is_iiit_manipur_alumni(uploaded_by) = true;

-- Function to manually approve questions (for moderators)
CREATE OR REPLACE FUNCTION approve_question(question_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE questions 
  SET status = 'approved', updated_at = now()
  WHERE id = question_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to reject questions (for moderators)
CREATE OR REPLACE FUNCTION reject_question(question_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE questions 
  SET status = 'rejected', updated_at = now()
  WHERE id = question_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;