# EduLang 2.0 - System Architecture

EduLang 2.0 is an AI-powered multilingual educational platform built entirely in **JavaScript (ES Modules and JSX)**. It combines **Genuine RAG** (Retrieval-Augmented Generation), **vector search with PostgreSQL + pgvector**, and an interactive **Smart Study Suite** designed for students and educators.

---

## 1. High-Level Architecture Overview

```mermaid
graph TD
    User["Student / Educator (Browser)"]
    
    subgraph Frontend ["Frontend (JavaScript / React 18 + Vite)"]
        UI["Smart Study UI (JSX)"]
        Tools["Study Suite (Ask, Quiz, Flashcards, Summary, Explain, Concepts)"]
        AuthContext["Supabase Auth State & Workspaces"]
    end
    
    subgraph Ingestion ["Ingestion & Security Engine"]
        SSRF["SSRF Guard (RFC1918 & Cloud Metadata Blocker)"]
        Chunker["Recursive Character Chunker (500ch / 100ov)"]
        Embedder["Hugging Face Embeddings (all-MiniLM-L6-v2, 384-dim)"]
    end
    
    subgraph Backend ["Backend Runtime (JavaScript ES Modules)"]
        DenoOak["Deno Oak Backend (backend-server.js)"]
        NodeServer["Node.js Runner (server.js)"]
        EdgeFunctions["Supabase Edge Functions (Deno JS)"]
    end
    
    subgraph Database ["Supabase PostgreSQL + pgvector"]
        VectorDB["document_chunks (vector 384)"]
        Sessions["study_sessions"]
        Resources["study_resources"]
        Messages["study_messages"]
        RLS["Row Level Security (auth.uid = user_id)"]
    end
    
    subgraph AI ["AI Foundation Models"]
        Gemini["Google Gemini (Flash Vision & Grounded Tutor)"]
        HF["Hugging Face Inference API"]
    end

    User --> UI
    UI --> AuthContext
    UI --> Tools
    Tools --> Backend
    Backend --> Ingestion
    Ingestion --> Embedder
    Embedder --> VectorDB
    Backend --> Database
    Backend --> Gemini
    Embedder --> HF
```

---

## 2. Core Pillars

### A. Genuine RAG Pipeline
1. **Document Intake**: Accepts PDFs, images (with Gemini OCR), plain text, and public web URLs.
2. **SSRF Guard**: Strict validation blocks loopback (`127.0.0.1`), RFC1918 private subnets (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`), and cloud metadata (`169.254.169.254`).
3. **Recursive Chunking**: Chunks text by paragraph and sentence boundaries with target size of 500 characters and 100 character overlap.
4. **Hugging Face Compatible Embeddings**: Generates dense 384-dimensional vector embeddings using `sentence-transformers/all-MiniLM-L6-v2` with L2 normalization.
5. **Top-K Vector Retrieval**: Executes cosine similarity search (`<=>` distance in PostgreSQL pgvector) scoped to the active session and authorized user.
6. **Evidence Guardrail**: If top similarity is below the threshold, the system explicitly responds that available documents lack sufficient evidence, preventing hallucinations.
7. **Grounded Answer & Citations**: Answers are generated with inline citations (`[Doc 1, Chunk 2]`), allowing students to click and inspect source excerpts.
8. **Contextual Follow-ups**: Automatically generates 3 relevant follow-up questions to stimulate deeper inquiry.

---

### B. Interactive Study Tools Suite

| Tool | Capability | Interactive Student UI |
|---|---|---|
| **Ask (RAG)** | Grounded Q&A over all materials in session | Chat with inline citations, evidence warning, and follow-ups |
| **Summarize** | Executive summary & bullet takeaways | Structured overview cards and key takeaways list |
| **Explain** | Conceptual explanations (ELI5) | Beginner-friendly breakdowns, real-world analogies, and step-by-step logic |
| **Quiz** | Dynamic multiple-choice questions | Interactive quiz player with live scoring and explanations |
| **Flashcards** | Active recall revision deck | 3D flip card viewer with hints, shuffle, and mastery tracking |
| **Key Concepts** | Core glossary and formulas | Searchable concept cards with 1-click Indian language translation |

---

### C. Multilingual Support
- Preserved and enhanced translation pipeline for major Indian languages:
  - Hindi (हिंदी)
  - Tamil (தமிழ்)
  - Telugu (తెలుగు)
  - Bengali (বাংলা)
  - Marathi (मराठी)
  - Gujarati (ગુજરાતી)
  - Kannada (ಕನ್ನಡ)
  - English
- Students can translate answers, concept definitions, and study notes in 1-click.

---

## 3. Database Schema & Security (pgvector & RLS)

- **`profiles`**: User storage quotas (default 50 MB) and account preferences.
- **`study_sessions`**: Session titles, metadata, user isolation.
- **`study_resources`**: Metadata, source type, file size, status (`pending`, `completed`, `failed`).
- **`document_chunks`**: Text chunks, token counts, `vector(384)` embeddings with IVFFlat cosine index.
- **`study_messages`**: Persistent conversations, citations, and follow-up chips.
- **`study_artifacts`**: Saved quizzes, flashcard decks, and summaries.
- **Row Level Security**: Every table enforces `auth.uid() = user_id`, guaranteeing user privacy. Guest mode safely operates in local sandbox mode.
