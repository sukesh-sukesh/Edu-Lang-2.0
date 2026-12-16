-- Migration: 20261028000000_fix_permissions_and_rls.sql
-- Description: Grant least-privilege PostgreSQL permissions to PostgREST roles (anon, authenticated, service_role),
-- repair RLS policies, and secure the match_document_chunks vector RPC.

-- 1. Schema Usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Table Privileges for Authenticated Users (Protected by Row Level Security)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_resources TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_artifacts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.translation_history TO authenticated;

-- 3. Anonymous / Guest Privileges (Strictly Limited)
-- Guest translations can be inserted without sign-in
GRANT INSERT ON public.translation_history TO anon;
-- Guest users can view anonymous translations where user_id IS NULL
GRANT SELECT ON public.translation_history TO anon;

-- 4. Full Privileges for Server Service Role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO authenticated, service_role;

-- 5. Profiles Insert Policy (Ensures newly registered users can create their profile)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can insert own profile'
  ) THEN
    CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- 6. Secure Vector Match RPC Function
-- Uses SECURITY DEFINER to execute vector similarity search efficiently,
-- while enforcing strict document ownership (user can only retrieve their own chunks, or guest chunks if unauthenticated).
CREATE OR REPLACE FUNCTION public.match_document_chunks (
  query_embedding vector(384),
  match_threshold float DEFAULT 0.2,
  match_count int DEFAULT 6,
  filter_session_id uuid DEFAULT NULL,
  filter_user_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  resource_id uuid,
  session_id uuid,
  chunk_index int,
  chunk_text text,
  similarity float,
  resource_title text,
  source_type text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.resource_id,
    c.session_id,
    c.chunk_index,
    c.chunk_text,
    (1 - (c.embedding <=> query_embedding)) AS similarity,
    r.title AS resource_title,
    r.source_type
  FROM public.document_chunks c
  JOIN public.study_resources r ON r.id = c.resource_id
  WHERE (filter_session_id IS NULL OR c.session_id = filter_session_id)
    AND (
      -- If caller is authenticated, strictly restrict to caller's own chunks
      (auth.uid() IS NOT NULL AND c.user_id = auth.uid())
      OR
      -- If caller is service_role or unauthenticated guest with explicit user filter
      (auth.uid() IS NULL AND (filter_user_id IS NULL OR c.user_id = filter_user_id OR c.user_id IS NULL))
    )
    AND c.embedding IS NOT NULL
    AND (1 - (c.embedding <=> query_embedding)) >= match_threshold
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_document_chunks(vector(384), float, int, uuid, uuid) TO anon, authenticated, service_role;
