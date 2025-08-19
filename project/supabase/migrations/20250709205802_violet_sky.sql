/*
  # Fix Alumni Profile Creation

  1. Ensure user profiles are created properly on signup
  2. Add better error handling for profile creation
  3. Fix any issues with role assignment
*/

-- Update the handle_new_user function to be more robust
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Insert user profile with better error handling
  INSERT INTO public.user_profiles (user_id, full_name, role)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', new.email, 'User'),
    COALESCE(new.raw_user_meta_data->>'role', 'general')
  )
  ON CONFLICT (user_id) DO UPDATE SET
    full_name = COALESCE(new.raw_user_meta_data->>'full_name', new.email, 'User'),
    role = COALESCE(new.raw_user_meta_data->>'role', 'general'),
    updated_at = now();
  
  RETURN new;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the user creation
    RAISE LOG 'Error creating user profile for %: %', new.id, SQLERRM;
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure the trigger exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Add a function to manually create missing profiles
CREATE OR REPLACE FUNCTION public.create_missing_profile(user_id uuid, full_name text DEFAULT 'User', role text DEFAULT 'general')
RETURNS void AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, full_name, role)
  VALUES (user_id, full_name, role)
  ON CONFLICT (user_id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;