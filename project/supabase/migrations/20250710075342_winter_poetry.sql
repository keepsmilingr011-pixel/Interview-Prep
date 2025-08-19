/*
  # Force Approve IIIT Questions and Debug

  1. Manually approve all questions from IIIT alumni
  2. Check database state
  3. Ensure triggers are working
*/

-- Check current state of questions
SELECT 
  'Current Questions' as info,
  status,
  count(*) as count
FROM questions
GROUP BY status;

-- Check users and their emails
SELECT 
  'User Emails' as info,
  u.email,
  up.role,
  count(q.id) as question_count
FROM auth.users u
LEFT JOIN user_profiles up ON u.id = up.user_id
LEFT JOIN questions q ON u.id = q.uploaded_by
GROUP BY u.email, up.role;

-- Force approve all questions from IIIT alumni (both domains)
UPDATE questions 
SET status = 'approved', updated_at = now()
WHERE uploaded_by IN (
  SELECT id FROM auth.users 
  WHERE email ILIKE '%@iiitmanipur.ac.in' 
     OR email ILIKE '%@iiitm.ac.in'
     OR email ILIKE '%iiitmanipur%'
     OR email ILIKE '%iiitm%'
);

-- Also approve questions where uploader_name suggests IIIT affiliation
UPDATE questions 
SET status = 'approved', updated_at = now()
WHERE status = 'pending'
  AND (uploader_name ILIKE '%iiit%' OR uploader_name ILIKE '%manipur%');

-- Check final state
SELECT 
  'Final State' as info,
  status,
  count(*) as count
FROM questions
GROUP BY status;

-- Show all questions with their details
SELECT 
  id,
  title,
  company,
  year,
  status,
  uploader_name,
  upload_type,
  created_at
FROM questions
ORDER BY created_at DESC;