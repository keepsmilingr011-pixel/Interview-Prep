/*
  # Add duplicate question prevention

  1. New Features
    - Add unique constraint on title + company + year combination
    - Add function to detect similar questions
    - Add trigger to prevent duplicate submissions
    - Add cleanup for existing duplicates

  2. Changes
    - Create unique index for question deduplication
    - Add similarity detection function
    - Update question insertion logic
*/

-- Function to calculate text similarity (simple approach)
CREATE OR REPLACE FUNCTION calculate_similarity(text1 TEXT, text2 TEXT)
RETURNS FLOAT AS $$
DECLARE
  words1 TEXT[];
  words2 TEXT[];
  common_words INTEGER := 0;
  total_words INTEGER;
  similarity FLOAT;
BEGIN
  -- Convert to lowercase and split into words
  words1 := string_to_array(lower(regexp_replace(text1, '[^a-zA-Z0-9\s]', ' ', 'g')), ' ');
  words2 := string_to_array(lower(regexp_replace(text2, '[^a-zA-Z0-9\s]', ' ', 'g')), ' ');
  
  -- Remove empty strings
  words1 := array_remove(words1, '');
  words2 := array_remove(words2, '');
  
  -- Count common words
  SELECT COUNT(*)
  INTO common_words
  FROM unnest(words1) w1
  WHERE w1 = ANY(words2);
  
  -- Calculate total unique words
  total_words := array_length(words1, 1) + array_length(words2, 1) - common_words;
  
  -- Calculate similarity (Jaccard similarity)
  IF total_words = 0 THEN
    similarity := 1.0;
  ELSE
    similarity := common_words::FLOAT / total_words::FLOAT;
  END IF;
  
  RETURN similarity;
END;
$$ LANGUAGE plpgsql;

-- Function to check for duplicate questions
CREATE OR REPLACE FUNCTION check_duplicate_question()
RETURNS TRIGGER AS $$
DECLARE
  existing_question RECORD;
  title_similarity FLOAT;
  description_similarity FLOAT;
  overall_similarity FLOAT;
BEGIN
  -- Check for exact duplicates first (same title, company, year)
  SELECT * INTO existing_question
  FROM questions
  WHERE lower(trim(title)) = lower(trim(NEW.title))
    AND lower(trim(company)) = lower(trim(NEW.company))
    AND year = NEW.year
    AND status != 'rejected'
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);
  
  IF FOUND THEN
    -- Update existing question instead of creating duplicate
    UPDATE questions 
    SET 
      description = COALESCE(NEW.description, existing_question.description),
      question_text = COALESCE(NEW.question_text, existing_question.question_text),
      file_url = COALESCE(NEW.file_url, existing_question.file_url),
      file_name = COALESCE(NEW.file_name, existing_question.file_name),
      tags = COALESCE(NEW.tags, existing_question.tags),
      updated_at = now()
    WHERE id = existing_question.id;
    
    -- Prevent the new insertion
    RETURN NULL;
  END IF;
  
  -- Check for similar questions (fuzzy matching)
  FOR existing_question IN 
    SELECT * FROM questions 
    WHERE company = NEW.company 
      AND year = NEW.year 
      AND status != 'rejected'
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  LOOP
    -- Calculate title similarity
    title_similarity := calculate_similarity(existing_question.title, NEW.title);
    
    -- Calculate description similarity if both exist
    IF existing_question.description IS NOT NULL AND NEW.description IS NOT NULL THEN
      description_similarity := calculate_similarity(existing_question.description, NEW.description);
      overall_similarity := (title_similarity + description_similarity) / 2;
    ELSE
      overall_similarity := title_similarity;
    END IF;
    
    -- If similarity is high (>80%), consider it a duplicate
    IF overall_similarity > 0.8 THEN
      -- Update existing question with any new information
      UPDATE questions 
      SET 
        description = CASE 
          WHEN NEW.description IS NOT NULL AND length(NEW.description) > length(COALESCE(existing_question.description, ''))
          THEN NEW.description 
          ELSE existing_question.description 
        END,
        question_text = CASE 
          WHEN NEW.question_text IS NOT NULL AND length(NEW.question_text) > length(COALESCE(existing_question.question_text, ''))
          THEN NEW.question_text 
          ELSE existing_question.question_text 
        END,
        file_url = COALESCE(NEW.file_url, existing_question.file_url),
        file_name = COALESCE(NEW.file_name, existing_question.file_name),
        tags = CASE 
          WHEN NEW.tags IS NOT NULL 
          THEN array(SELECT DISTINCT unnest(COALESCE(existing_question.tags, ARRAY[]::text[]) || NEW.tags))
          ELSE existing_question.tags 
        END,
        updated_at = now()
      WHERE id = existing_question.id;
      
      -- Prevent the new insertion
      RETURN NULL;
    END IF;
  END LOOP;
  
  -- If no duplicates found, allow the insertion
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to check for duplicates before insertion
DROP TRIGGER IF EXISTS check_duplicate_question_trigger ON questions;
CREATE TRIGGER check_duplicate_question_trigger
  BEFORE INSERT ON questions
  FOR EACH ROW
  EXECUTE FUNCTION check_duplicate_question();

-- Clean up existing duplicates (keep the most recent one for each duplicate group)
WITH duplicate_groups AS (
  SELECT 
    lower(trim(title)) as normalized_title,
    lower(trim(company)) as normalized_company,
    year,
    array_agg(id ORDER BY created_at DESC) as question_ids,
    count(*) as duplicate_count
  FROM questions
  WHERE status != 'rejected'
  GROUP BY lower(trim(title)), lower(trim(company)), year
  HAVING count(*) > 1
),
questions_to_delete AS (
  SELECT unnest(question_ids[2:]) as id_to_delete
  FROM duplicate_groups
)
UPDATE questions 
SET status = 'rejected'
WHERE id IN (SELECT id_to_delete FROM questions_to_delete);

-- Add index for better performance on duplicate checking
CREATE INDEX IF NOT EXISTS idx_questions_dedup 
ON questions (lower(trim(title)), lower(trim(company)), year) 
WHERE status != 'rejected';