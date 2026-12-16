// Centralized API Client for EduLang 2.0 (100% JavaScript)
import { supabase } from "@/integrations/supabase/client.js";

/**
 * Resolves the backend API base URL.
 * - Prioritizes VITE_BACKEND_URL if explicitly configured.
 * - Defaults to http://localhost:8000 in development (Node/Deno server runner).
 * - Uses Supabase Cloud Edge Functions only when explicitly enabled via VITE_USE_SUPABASE_FUNCTIONS="true".
 */
export const getApiBaseUrl = () => {
  const customBackend = import.meta.env.VITE_BACKEND_URL;
  if (customBackend) return customBackend.replace(/\/$/, "");

  // In local development, direct calls to the running backend server on port 8000
  if (import.meta.env.DEV) {
    return "http://localhost:8000";
  }

  // If deployed to production with Supabase Edge Functions enabled
  const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
  const supabaseUrl = rawSupabaseUrl.startsWith("//")
    ? `https:${rawSupabaseUrl}`
    : rawSupabaseUrl && !rawSupabaseUrl.startsWith("http://") && !rawSupabaseUrl.startsWith("https://")
    ? `https://${rawSupabaseUrl}`
    : rawSupabaseUrl;

  if (
    import.meta.env.VITE_USE_SUPABASE_FUNCTIONS === "true" &&
    supabaseUrl &&
    !supabaseUrl.includes("placeholder")
  ) {
    return `${supabaseUrl}/functions/v1`;
  }

  return "http://localhost:8000";
};

/**
 * Universal API fetch helper with auth header forwarding and diagnostics
 */
export async function callApi(path, body) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;

  // Attach active Supabase session access token if available
  const headers = {
    'Content-Type': 'application/json',
  };
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  } catch (_e) {
    // Continue unauthenticated if session retrieval fails
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      let errorMsg = `Server returned ${res.status}`;
      try {
        const errJson = await res.json();
        errorMsg = errJson.error || errorMsg;
      } catch (_e) {
        const text = await res.text();
        if (text) errorMsg = text;
      }
      throw new Error(errorMsg);
    }

    return await res.json();
  } catch (err) {
    console.error(`API Call failed [${path}]:`, err);
    // Provide clean, actionable diagnostic message if network connection failed
    if (err.name === 'TypeError' && err.message.toLowerCase().includes('fetch')) {
      throw new Error(
        `Unable to connect to backend server at ${baseUrl}. Ensure the backend server is running ('npm run server:node'). (${err.message})`
      );
    }
    throw err;
  }
}

/**
 * Check backend health status
 */
export async function checkBackendHealth() {
  const baseUrl = getApiBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { ok: false, status: res.status, url: baseUrl };
    const data = await res.json();
    return { ok: true, data, url: baseUrl };
  } catch (err) {
    return { ok: false, error: err.message, url: baseUrl };
  }
}

// ==================== CORE SERVICES ====================

/**
 * Perform OCR on an image
 */
export async function performOcr(imageBase64) {
  return await callApi('/ocr', { imageBase64 });
}

/**
 * Translate text between languages
 */
export async function performTranslation({ text, sourceLanguage, targetLanguage, userId = null }) {
  return await callApi('/translate', {
    text,
    sourceLanguage,
    targetLanguage,
    userId,
  });
}

/**
 * Process and Ingest a Study Resource (Chunking, Embedding, Storage)
 */
export async function processResource(payload) {
  return await callApi('/process-resource', payload);
}

/**
 * Genuine RAG Chat
 */
export async function askRagQuestion({ question, sessionId, userId = null, history = [], documentText = '' }) {
  return await callApi('/rag-chat', {
    question,
    sessionId,
    userId,
    history,
    documentText,
  });
}

/**
 * Run a specialized Study Tool (summarize, explain, quiz, flashcards, key_concepts)
 */
export async function runStudyTool({ toolType, sessionId, userId = null, documentText = '', conceptOrTopic = '' }) {
  return await callApi('/study-tools', {
    toolType,
    sessionId,
    userId,
    documentText,
    conceptOrTopic,
  });
}

// ==================== SUPABASE DATA HELPERS ====================

/**
 * Fetch all study sessions for a user (or local fallback)
 */
export async function fetchStudySessions(userId) {
  try {
    let query = supabase
      .from('study_sessions')
      .select('*')
      .order('updated_at', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (data && data.length > 0) return data;
  } catch (err) {
    console.warn('Using local session store fallback:', err.message);
  }

  // Local storage fallback for offline/guest usage
  const local = localStorage.getItem('edulang_sessions');
  if (local) {
    try { return JSON.parse(local); } catch (_e) { /* ignore parse error */ }
  }
  return [];
}

/**
 * Create a new study session
 */
export async function createStudySession({ title, description = '', userId = null }) {
  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .insert({
        title: title || 'New Study Session',
        description,
        user_id: userId,
      })
      .select()
      .single();

    if (!error && data) return data;
  } catch (err) {
    console.warn('Fallback create session in localStorage:', err.message);
  }

  // LocalStorage fallback
  const newSession = {
    id: `local-session-${Date.now()}`,
    title: title || 'New Study Session',
    description,
    user_id: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const sessions = await fetchStudySessions(userId);
  const updated = [newSession, ...sessions];
  localStorage.setItem('edulang_sessions', JSON.stringify(updated));
  return newSession;
}

/**
 * Update study session title or description
 */
export async function updateStudySession(sessionId, updates) {
  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', sessionId)
      .select()
      .single();

    if (!error && data) return data;
  } catch (err) {
    console.warn('Fallback update session in localStorage:', err.message);
  }

  const local = localStorage.getItem('edulang_sessions');
  if (local) {
    try {
      const list = JSON.parse(local);
      const updated = list.map(s => s.id === sessionId ? { ...s, ...updates, updated_at: new Date().toISOString() } : s);
      localStorage.setItem('edulang_sessions', JSON.stringify(updated));
      return updated.find(s => s.id === sessionId);
    } catch (_e) { /* ignore parse error */ }
  }
  return null;
}

/**
 * Delete study session
 */
export async function deleteStudySession(sessionId) {
  try {
    await supabase.from('study_sessions').delete().eq('id', sessionId);
  } catch (err) {
    console.warn('Fallback delete session from localStorage:', err.message);
  }

  const local = localStorage.getItem('edulang_sessions');
  if (local) {
    try {
      const list = JSON.parse(local);
      const updated = list.filter(s => s.id !== sessionId);
      localStorage.setItem('edulang_sessions', JSON.stringify(updated));
    } catch (_e) { /* ignore parse error */ }
  }
}

/**
 * Fetch resources for a session
 */
export async function fetchSessionResources(sessionId) {
  try {
    const { data, error } = await supabase
      .from('study_resources')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (!error && data) return data;
  } catch (err) {
    console.warn('Fallback fetch resources from localStorage:', err.message);
  }

  const local = localStorage.getItem(`edulang_resources_${sessionId}`);
  if (local) {
    try { return JSON.parse(local); } catch (_e) { /* ignore parse error */ }
  }
  return [];
}

/**
 * Save resource locally if offline
 */
export function saveLocalResource(sessionId, resource) {
  const local = localStorage.getItem(`edulang_resources_${sessionId}`);
  let list = [];
  if (local) {
    try { list = JSON.parse(local); } catch (_e) { /* ignore parse error */ }
  }
  list = [resource, ...list];
  localStorage.setItem(`edulang_resources_${sessionId}`, JSON.stringify(list));
}

/**
 * Fetch messages for a session (from Supabase or local storage)
 */
export async function fetchSessionMessages(sessionId) {
  if (!sessionId) return [];
  try {
    const { data, error } = await supabase
      .from('study_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations || [],
        followUpSuggestions: m.follow_up_suggestions || [],
        insufficientEvidence: m.study_data?.insufficientEvidence || false,
        isGrounded: m.study_data?.isGrounded ?? true,
        toolType: m.tool_type,
        createdAt: m.created_at,
      }));
    }
  } catch (err) {
    console.warn('Fallback fetch messages from localStorage:', err.message);
  }

  const local = localStorage.getItem(`edulang_messages_${sessionId}`);
  if (local) {
    try { return JSON.parse(local); } catch (_e) { /* ignore */ }
  }
  return [];
}

/**
 * Save a message to a session (in Supabase or local storage)
 */
export async function saveSessionMessage(sessionId, message, userId = null) {
  if (!sessionId || !message) return null;

  try {
    const { data, error } = await supabase
      .from('study_messages')
      .insert({
        session_id: sessionId,
        user_id: userId,
        role: message.role || 'assistant',
        tool_type: message.toolType || 'ask',
        content: message.content || '',
        citations: message.citations || [],
        follow_up_suggestions: message.followUpSuggestions || [],
        study_data: {
          insufficientEvidence: message.insufficientEvidence || false,
          isGrounded: message.isGrounded ?? true,
        },
      })
      .select()
      .single();

    if (!error && data) return data;
  } catch (err) {
    console.warn('Fallback saving message to localStorage:', err.message);
  }

  // Local storage save
  const localKey = `edulang_messages_${sessionId}`;
  const existing = JSON.parse(localStorage.getItem(localKey) || '[]');
  const updated = [...existing, message];
  localStorage.setItem(localKey, JSON.stringify(updated));
  return message;
}

/**
 * Fetch study artifacts for a session
 */
export async function fetchSessionArtifacts(sessionId) {
  if (!sessionId) return {};
  try {
    const { data, error } = await supabase
      .from('study_artifacts')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      const artifactMap = {};
      data.forEach(item => {
        if (!artifactMap[item.artifact_type]) {
          artifactMap[item.artifact_type] = item.content;
        }
      });
      return artifactMap;
    }
  } catch (err) {
    console.warn('Fallback fetch artifacts from localStorage:', err.message);
  }

  const local = localStorage.getItem(`edulang_artifacts_${sessionId}`);
  if (local) {
    try { return JSON.parse(local); } catch (_e) { /* ignore */ }
  }
  return {};
}

/**
 * Save study artifact
 */
export async function saveSessionArtifact(sessionId, artifactType, title, content, userId = null) {
  if (!sessionId || !artifactType) return null;

  try {
    const { data, error } = await supabase
      .from('study_artifacts')
      .insert({
        session_id: sessionId,
        user_id: userId,
        artifact_type: artifactType,
        title: title || `${artifactType} Artifact`,
        content: content || {},
      })
      .select()
      .single();

    if (!error && data) return data;
  } catch (err) {
    console.warn('Fallback saving artifact to localStorage:', err.message);
  }

  const localKey = `edulang_artifacts_${sessionId}`;
  const existing = JSON.parse(localStorage.getItem(localKey) || '{}');
  existing[artifactType] = content;
  localStorage.setItem(localKey, JSON.stringify(existing));
  return content;
}
