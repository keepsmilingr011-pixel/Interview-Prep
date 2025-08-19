/*
  # Aggressive Duplicate Question Cleanup

  This migration will:
  1. Identify and remove all duplicate questions aggressively
  2. Keep only the best version of each unique question
  3. Create a robust system to prevent future duplicates
*/

-- First, let's see what we're working with
DO $$
DECLARE
    duplicate_count INTEGER;
BEGIN
    -- Count potential duplicates
    SELECT COUNT(*) INTO duplicate_count
    FROM (
        SELECT 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))) as clean_title,
            LOWER(TRIM(company)) as clean_company,
            COUNT(*) as cnt
        FROM questions 
        WHERE status != 'rejected'
        GROUP BY 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))),
            LOWER(TRIM(company))
        HAVING COUNT(*) > 1
    ) duplicates;
    
    RAISE NOTICE 'Found % groups of duplicate questions', duplicate_count;
END $$;

-- Create a function to aggressively clean duplicates
CREATE OR REPLACE FUNCTION aggressive_duplicate_cleanup()
RETURNS INTEGER AS $$
DECLARE
    removed_count INTEGER := 0;
    question_group RECORD;
    best_question RECORD;
    duplicate_question RECORD;
BEGIN
    -- Find all groups of duplicate questions (ignoring year differences)
    FOR question_group IN
        SELECT 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))) as clean_title,
            LOWER(TRIM(company)) as clean_company
        FROM questions 
        WHERE status != 'rejected'
        GROUP BY 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))),
            LOWER(TRIM(company))
        HAVING COUNT(*) > 1
    LOOP
        -- Find the best question in this group (most complete, most recent)
        SELECT * INTO best_question
        FROM questions q
        WHERE 
            LOWER(TRIM(REGEXP_REPLACE(q.title, '[^a-zA-Z0-9\s]', '', 'g'))) = question_group.clean_title
            AND LOWER(TRIM(q.company)) = question_group.clean_company
            AND q.status != 'rejected'
        ORDER BY 
            -- Prioritize by completeness and recency
            (CASE WHEN q.status = 'approved' THEN 100 ELSE 0 END) +
            (COALESCE(LENGTH(q.description), 0)) +
            (COALESCE(LENGTH(q.question_text), 0)) +
            (CASE WHEN q.file_url IS NOT NULL THEN 50 ELSE 0 END) +
            (COALESCE(array_length(q.tags, 1), 0) * 10) +
            (EXTRACT(EPOCH FROM q.created_at) / 1000000) DESC
        LIMIT 1;

        -- Mark all other questions in this group as rejected
        FOR duplicate_question IN
            SELECT * 
            FROM questions q
            WHERE 
                LOWER(TRIM(REGEXP_REPLACE(q.title, '[^a-zA-Z0-9\s]', '', 'g'))) = question_group.clean_title
                AND LOWER(TRIM(q.company)) = question_group.clean_company
                AND q.id != best_question.id
                AND q.status != 'rejected'
        LOOP
            -- Merge valuable information into the best question
            UPDATE questions 
            SET 
                description = CASE 
                    WHEN LENGTH(COALESCE(description, '')) < LENGTH(COALESCE(duplicate_question.description, ''))
                    THEN duplicate_question.description
                    ELSE description
                END,
                question_text = CASE 
                    WHEN LENGTH(COALESCE(question_text, '')) < LENGTH(COALESCE(duplicate_question.question_text, ''))
                    THEN duplicate_question.question_text
                    ELSE question_text
                END,
                tags = CASE 
                    WHEN tags IS NULL AND duplicate_question.tags IS NOT NULL
                    THEN duplicate_question.tags
                    WHEN tags IS NOT NULL AND duplicate_question.tags IS NOT NULL
                    THEN (
                        SELECT ARRAY(
                            SELECT DISTINCT unnest(tags || duplicate_question.tags)
                        )
                    )
                    ELSE tags
                END,
                file_url = COALESCE(file_url, duplicate_question.file_url),
                file_name = COALESCE(file_name, duplicate_question.file_name),
                updated_at = NOW()
            WHERE id = best_question.id;

            -- Mark duplicate as rejected
            UPDATE questions 
            SET 
                status = 'rejected',
                updated_at = NOW()
            WHERE id = duplicate_question.id;

            removed_count := removed_count + 1;
            
            RAISE NOTICE 'Merged duplicate question: % (ID: %) into best version (ID: %)', 
                duplicate_question.title, duplicate_question.id, best_question.id;
        END LOOP;
    END LOOP;

    RETURN removed_count;
END;
$$ LANGUAGE plpgsql;

-- Run the aggressive cleanup
DO $$
DECLARE
    removed_count INTEGER;
BEGIN
    SELECT aggressive_duplicate_cleanup() INTO removed_count;
    RAISE NOTICE 'Aggressive cleanup completed. Removed % duplicate questions.', removed_count;
END $$;

-- Create an improved duplicate prevention function
CREATE OR REPLACE FUNCTION prevent_duplicate_questions_v2()
RETURNS TRIGGER AS $$
DECLARE
    existing_question RECORD;
    clean_title TEXT;
    clean_company TEXT;
BEGIN
    -- Normalize the new question data
    clean_title := LOWER(TRIM(REGEXP_REPLACE(NEW.title, '[^a-zA-Z0-9\s]', '', 'g')));
    clean_company := LOWER(TRIM(NEW.company));
    
    -- Check for existing question with same normalized title and company (ignore year)
    SELECT * INTO existing_question
    FROM questions 
    WHERE 
        LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))) = clean_title
        AND LOWER(TRIM(company)) = clean_company
        AND status != 'rejected'
        AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- If duplicate found, merge information and prevent insertion
    IF existing_question.id IS NOT NULL THEN
        -- Update existing question with any better information
        UPDATE questions 
        SET 
            description = CASE 
                WHEN LENGTH(COALESCE(description, '')) < LENGTH(COALESCE(NEW.description, ''))
                THEN NEW.description
                ELSE description
            END,
            question_text = CASE 
                WHEN LENGTH(COALESCE(question_text, '')) < LENGTH(COALESCE(NEW.question_text, ''))
                THEN NEW.question_text
                ELSE question_text
            END,
            tags = CASE 
                WHEN tags IS NULL AND NEW.tags IS NOT NULL
                THEN NEW.tags
                WHEN tags IS NOT NULL AND NEW.tags IS NOT NULL
                THEN (
                    SELECT ARRAY(
                        SELECT DISTINCT unnest(tags || NEW.tags)
                    )
                )
                ELSE tags
            END,
            file_url = COALESCE(file_url, NEW.file_url),
            file_name = COALESCE(file_name, NEW.file_name),
            year = GREATEST(year, NEW.year), -- Keep the most recent year
            updated_at = NOW()
        WHERE id = existing_question.id;
        
        RAISE NOTICE 'Prevented duplicate insertion. Merged into existing question ID: %', existing_question.id;
        
        -- Prevent the insertion by returning NULL
        RETURN NULL;
    END IF;
    
    -- If no duplicate, allow the insertion
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop old trigger and create new one
DROP TRIGGER IF EXISTS check_duplicate_question_trigger ON questions;
CREATE TRIGGER prevent_duplicate_questions_v2_trigger
    BEFORE INSERT ON questions
    FOR EACH ROW
    EXECUTE FUNCTION prevent_duplicate_questions_v2();

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_questions_normalized_dedup 
ON questions (
    LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))),
    LOWER(TRIM(company))
) 
WHERE status != 'rejected';

-- Final verification
DO $$
DECLARE
    remaining_duplicates INTEGER;
BEGIN
    SELECT COUNT(*) INTO remaining_duplicates
    FROM (
        SELECT 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))) as clean_title,
            LOWER(TRIM(company)) as clean_company,
            COUNT(*) as cnt
        FROM questions 
        WHERE status != 'rejected'
        GROUP BY 
            LOWER(TRIM(REGEXP_REPLACE(title, '[^a-zA-Z0-9\s]', '', 'g'))),
            LOWER(TRIM(company))
        HAVING COUNT(*) > 1
    ) duplicates;
    
    RAISE NOTICE 'After cleanup: % groups of duplicate questions remain', remaining_duplicates;
END $$;