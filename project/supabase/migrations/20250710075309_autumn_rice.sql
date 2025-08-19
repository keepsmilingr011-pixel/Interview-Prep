/*
  # Debug and Fix Question Visibility Issues

  1. Check current question status
  2. Ensure auto-approval is working
  3. Fix any policy issues
  4. Verify questions are properly approved
*/

-- First, let's see what questions exist and their status
SELECT 
  id,
  title,
  company,
  year,
  status,
  uploaded_by,
  uploader_name,
  created_at
FROM questions
ORDER BY created_at DESC;

-- Check if there are any pending questions from IIIT alumni
SELECT 
  q.id,
  q.title,
  q.status,
  u.email,
  q.uploader_name
FROM questions q
JOIN auth.users u ON q.uploaded_by = u.id
WHERE q.status = 'pending'
  AND (u.email ILIKE '%@iiitmanipur.ac.in' OR u.email ILIKE '%@iiitm.ac.in');

-- Force approve any pending questions from IIIT alumni
UPDATE questions 
SET status = 'approved', updated_at = now()
WHERE status = 'pending' 
  AND uploaded_by IN (
    SELECT id FROM auth.users 
    WHERE email ILIKE '%@iiitmanipur.ac.in' 
       OR email ILIKE '%@iiitm.ac.in'
  );

-- Verify the auto-approval function is working
SELECT is_iiit_manipur_alumni(uploaded_by) as is_iiit_alumni, status, count(*)
FROM questions
GROUP BY is_iiit_manipur_alumni(uploaded_by), status;

-- Check if there are any approved questions
SELECT count(*) as approved_questions_count
FROM questions
WHERE status = 'approved';