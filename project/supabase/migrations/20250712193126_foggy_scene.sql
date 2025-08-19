/*
  # Remove Duplicate Questions Immediately

  1. Identify and remove duplicate questions
  2. Keep only the best version of each question
  3. Update the duplicate prevention system
  4. Ensure questions appear only once
*/

-- First, let's see what duplicates exist
DO $$
DECLARE
    duplicate_record RECORD;
    keep_id UUID;
    duplicate_ids UUID[];
BEGIN
    -- Find groups of duplicate questions
    FOR duplicate_record IN
        SELECT 
            LOWER(TRIM(title)) as norm_title,
            LOWER(TRIM(company)) as norm_company,
            year,
            array_agg(id ORDER BY 
                CASE WHEN status = 'approved' THEN 1 ELSE 2 END,
                COALESCE(LENGTH(description), 0) + COALESCE(LENGTH(question_text), 0) DESC,
                created_at DESC
            ) as question_ids,
            COUNT(*) as duplicate_count
        FROM questions 
        WHERE status != 'rejected'
        GROUP BY LOWER(TRIM(title)), LOWER(TRIM(company)), year
        HAVING COUNT(*) > 1
    LOOP
        -- Keep the first (best) question
        keep_id := duplicate_record.question_ids[1];
        duplicate_ids := duplicate_record.question_ids[2:];
        
        -- Merge information from duplicates into the kept question
        UPDATE questions 
        SET 
            description = COALESCE(
                NULLIF(description, ''),
                (SELECT description FROM questions WHERE id = ANY(duplicate_ids) AND description IS NOT NULL AND description != '' LIMIT 1)
            ),
            question_text = COALESCE(
                NULLIF(question_text, ''),
                (SELECT question_text FROM questions WHERE id = ANY(duplicate_ids) AND question_text IS NOT NULL AND question_text != '' LIMIT 1)
            ),
            tags = COALESCE(
                tags,
                (SELECT tags FROM questions WHERE id = ANY(duplicate_ids) AND tags IS NOT NULL LIMIT 1)
            ),
            file_url = COALESCE(
                file_url,
                (SELECT file_url FROM questions WHERE id = ANY(duplicate_ids) AND file_url IS NOT NULL LIMIT 1)
            ),
            file_name = COALESCE(
                file_name,
                (SELECT file_name FROM questions WHERE id = ANY(duplicate_ids) AND file_name IS NOT NULL LIMIT 1)
            ),
            status = 'approved',
            updated_at = NOW()
        WHERE id = keep_id;
        
        -- Mark duplicates as rejected
        UPDATE questions 
        SET status = 'rejected', updated_at = NOW()
        WHERE id = ANY(duplicate_ids);
        
        RAISE NOTICE 'Processed duplicate group: % questions for "%" at % (%)', 
            duplicate_record.duplicate_count, 
            duplicate_record.norm_title, 
            duplicate_record.norm_company, 
            duplicate_record.year;
    END LOOP;
END $$;

-- Create a more robust duplicate prevention function
CREATE OR REPLACE FUNCTION prevent_duplicate_questions()
RETURNS TRIGGER AS $$
DECLARE
    existing_question_id UUID;
    norm_title TEXT;
    norm_company TEXT;
BEGIN
    -- Normalize the title and company for comparison
    norm_title := LOWER(TRIM(REGEXP_REPLACE(NEW.title, '[^\w\s]', '', 'g')));
    norm_company := LOWER(TRIM(NEW.company));
    
    -- Check for existing question with same normalized title, company, and year
    SELECT id INTO existing_question_id
    FROM questions 
    WHERE LOWER(TRIM(REGEXP_REPLACE(title, '[^\w\s]', '', 'g'))) = norm_title
      AND LOWER(TRIM(company)) = norm_company
      AND year = NEW.year
      AND status != 'rejected'
    LIMIT 1;
    
    -- If duplicate found, merge information and prevent insertion
    IF existing_question_id IS NOT NULL THEN
        -- Update existing question with any new information
        UPDATE questions 
        SET 
            description = CASE 
                WHEN COALESCE(LENGTH(description), 0) < COALESCE(LENGTH(NEW.description), 0) 
                THEN NEW.description 
                ELSE description 
            END,
            question_text = CASE 
                WHEN COALESCE(LENGTH(question_text), 0) < COALESCE(LENGTH(NEW.question_text), 0) 
                THEN NEW.question_text 
                ELSE question_text 
            END,
            tags = CASE 
                WHEN tags IS NULL AND NEW.tags IS NOT NULL 
                THEN NEW.tags 
                ELSE tags 
            END,
            file_url = CASE 
                WHEN file_url IS NULL AND NEW.file_url IS NOT NULL 
                THEN NEW.file_url 
                ELSE file_url 
            END,
            file_name = CASE 
                WHEN file_name IS NULL AND NEW.file_name IS NOT NULL 
                THEN NEW.file_name 
                ELSE file_name 
            END,
            status = 'approved',
            updated_at = NOW()
        WHERE id = existing_question_id;
        
        -- Prevent the new insertion by returning NULL
        RETURN NULL;
    END IF;
    
    -- If no duplicate, allow the insertion
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS check_duplicate_question_trigger ON questions;

-- Create the trigger
CREATE TRIGGER check_duplicate_question_trigger
    BEFORE INSERT ON questions
    FOR EACH ROW
    EXECUTE FUNCTION prevent_duplicate_questions();

-- Ensure all remaining questions are approved
UPDATE questions 
SET status = 'approved' 
WHERE status = 'pending' AND uploaded_by IS NOT NULL;