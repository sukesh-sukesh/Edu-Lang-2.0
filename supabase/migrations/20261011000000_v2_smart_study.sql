-- EduLang 2.0 Smart Study Platform Migration
-- Enables pgvector, creates sessions, resources, chunks, messages, and study artifacts with strict RLS.

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. User Profiles Table (quota & metadata)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  storage_used_bytes BIGINT DEFAULT 0,
  storage_limit_bytes BIGINT DEFAULT 52428800, -- 50 MB default storage limit
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Study Sessions Table
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  title TEXT NOT NULL DEFAULT 'Untitled Study Session',
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Study Resources Table (PDFs, Images, TXT, DOCX, URLs)
CREATE TABLE IF NOT EXISTS public.study_resources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.study_sessions(id) ON DELETE CASCADE,
  user_id UUID,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('file', 'url', 'ocr', 'text')),
  file_name TEXT,
  file_size BIGINT DEFAULT 0,
  mime_type TEXT,
  source_url TEXT,
  raw_text TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 5. Document Chunks Table with Vector Embeddings (384-dimensional for all-MiniLM-L6-v2)
CREATE TABLE IF NOT EXISTS public.document_chunks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  resource_id UUID NOT NULL REFERENCES public.study_resources(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.study_sessions(id) ON DELETE CASCADE,
  user_id UUID,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  token_count INTEGER,
  embedding vector(384),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 6. Study Messages / Persistent Conversations
CREATE TABLE IF NOT EXISTS public.study_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.study_sessions(id) ON DELETE CASCADE,
  user_id UUID,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  tool_type TEXT NOT NULL DEFAULT 'ask' CHECK (tool_type IN ('ask', 'summarize', 'explain', 'quiz', 'flashcards', 'key_concepts', 'general')),
  content TEXT NOT NULL,
  citations JSONB DEFAULT '[]'::jsonb,
  follow_up_suggestions JSONB DEFAULT '[]'::jsonb,
  study_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 7. Study Artifacts Table (Saved Quizzes, Flashcard decks, Summaries)
CREATE TABLE IF NOT EXISTS public.study_artifacts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.study_sessions(id) ON DELETE CASCADE,
  user_id UUID,
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('summary', 'quiz', 'flashcards', 'key_concepts')),
  title TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 8. Indexes for High-Performance Queries
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_id ON public.study_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_session ON public.study_resources(session_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_user ON public.study_resources(user_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_resource ON public.document_chunks(resource_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_session ON public.document_chunks(session_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_user ON public.document_chunks(user_id);
CREATE INDEX IF NOT EXISTS idx_study_messages_session ON public.study_messages(session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_study_artifacts_session ON public.study_artifacts(session_id);

-- Optional HNSW index on embeddings for fast Top-K cosine search
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding 
ON public.document_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- 9. Match Document Chunks RPC (Vector Similarity Retrieval)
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
      -- If caller is authenticated, enforce auth.uid() scoping strictly
      (auth.uid() IS NOT NULL AND c.user_id = auth.uid())
      OR
      -- If caller is service-role or unauthenticated, respect explicit filter
      (auth.uid() IS NULL AND (filter_user_id IS NULL OR c.user_id = filter_user_id OR c.user_id IS NULL))
    )
    AND c.embedding IS NOT NULL
    AND (1 - (c.embedding <=> query_embedding)) >= match_threshold
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- 10. Row Level Security Policies

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_artifacts ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view own profile" 
ON public.profiles FOR SELECT 
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE 
USING (auth.uid() = id);

-- Study Sessions Policies
CREATE POLICY "Users can view own sessions" 
ON public.study_sessions FOR SELECT 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert own sessions" 
ON public.study_sessions FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can update own sessions" 
ON public.study_sessions FOR UPDATE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete own sessions" 
ON public.study_sessions FOR DELETE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- Study Resources Policies
CREATE POLICY "Users can view own resources" 
ON public.study_resources FOR SELECT 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert own resources" 
ON public.study_resources FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can update own resources" 
ON public.study_resources FOR UPDATE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete own resources" 
ON public.study_resources FOR DELETE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- Document Chunks Policies
CREATE POLICY "Users can view own chunks" 
ON public.document_chunks FOR SELECT 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert own chunks" 
ON public.document_chunks FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete own chunks" 
ON public.document_chunks FOR DELETE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- Study Messages Policies
CREATE POLICY "Users can view own messages" 
ON public.study_messages FOR SELECT 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert own messages" 
ON public.study_messages FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete own messages" 
ON public.study_messages FOR DELETE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- Study Artifacts Policies
CREATE POLICY "Users can view own artifacts" 
ON public.study_artifacts FOR SELECT 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert own artifacts" 
ON public.study_artifacts FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can update own artifacts" 
ON public.study_artifacts FOR UPDATE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete own artifacts" 
ON public.study_artifacts FOR DELETE 
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);
