<<<<<<< HEAD
# EduLang 2.0 - Multilingual AI Educational Platform

EduLang 2.0 is an AI-powered educational platform built **100% in JavaScript (ES Modules and JSX)**. It combines **Genuine RAG (Retrieval-Augmented Generation)** with **PostgreSQL pgvector**, open-source Hugging Face embeddings, and an interactive **Smart Study Suite** designed for students and educators.

---

## ✨ Features

### 🎓 Smart Study Suite
- **Genuine RAG & Grounded Chat**: Ask questions across your uploaded study materials. Answers include interactive citations (`[Doc 1, Chunk 2]`), similarity scores, and a guardrail that warns if there is insufficient evidence in the document.
- **Contextual Follow-ups**: Receive 3 intelligent follow-up questions tailored to your conversation.
- **Interactive Quizzes**: Generate custom multiple-choice examination questions with real-time scoring, instant answer feedback, and detailed explanations.
- **3D Flashcards**: Flip cards for active recall with front/back views, hints, shuffle, and mastery tracking.
- **Executive Summaries**: Distill lengthy documents into structured summaries with bullet takeaways.
- **Intuitive Explainer (ELI5)**: Break down difficult concepts into simple terms, analogies, and step-by-step logic.
- **Key Concepts & Glossary**: Index important terminology with 1-click translation into Indian languages.

### 📚 Resource Ingestion & Library
- **Multi-Format Support**: Ingest PDFs, images (with Gemini OCR), TXT, DOCX, or public web URLs.
- **SSRF Protection**: Prevents Server-Side Request Forgery by rejecting private IP addresses (`10.x`, `192.168.x`, `127.0.0.1`), loopback, and cloud metadata (`169.254.169.254`).
- **Quota Tracking**: Monitor file sizes against a configurable storage limit (default: 50MB per user).
- **Persistent Study Sessions**: Create, rename, switch, and delete isolated study sessions.

### 🇮🇳 Multilingual Accessibility
- Translate any document text, summary, quiz, or answer into:
  - **Hindi (हिंदी)**, **Tamil (தமிழ்)**, **Telugu (తెలుగు)**, **Bengali (বাংলা)**, **Marathi (मराठी)**, **Gujarati (ગુજરાતી)**, **Kannada (ಕನ್ನಡ)**, and **English**.

### 🔒 Security & Row Level Security
- Supabase Authentication (Email/Password & Guest Demo Mode).
- Strict Row Level Security (RLS) ensures users can only access their own sessions, resources, and messages.

---

## 🛠️ Technology Stack (100% JavaScript)

- **Frontend**: React 18, JSX, Tailwind CSS, Lucide Icons, Radix UI primitives, Vite 5.
- **Backend**:
  - Deno Oak Server (`backend-server.js`) using JavaScript ES modules.
  - Node.js Runner (`server.js`) for running purely on Node.js without Deno.
  - Supabase Edge Functions in JavaScript.
- **Database & Vector Search**: Supabase PostgreSQL with `pgvector` extension (384-dimensional dense vectors).
- **Embeddings**: Open-source Hugging Face `sentence-transformers/all-MiniLM-L6-v2` with local deterministic fallback.
- **AI Vision & Tutor**: Google Gemini Flash (Vision OCR and grounded answering).

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v20 or higher
- **npm** or **bun**

### 2. Installation
```bash
npm install
```

### 3. Environment Configuration
Create or verify your `.env` file:
```env
# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Foundation Models
GEMINI_API_KEY=your-gemini-api-key
HUGGINGFACE_API_KEY=your-hf-token (optional, for remote embedding inference)
```

### 4. Running Locally

#### Start Frontend (Vite)
```bash
npm run dev
```
Open [http://localhost:8080](http://localhost:8080) in your browser.

#### Start Backend
- **Via Node.js**:
  ```bash
  npm run server:node
  ```
- **Via Deno**:
  ```bash
  npm run server:deno
  ```

---

## 🧪 Testing

Run the automated test suite covering chunking, SSRF protection, vector embeddings, and study tools:
```bash
npm test
```

---

## 📂 Project Structure

```
├── src/
│   ├── components/
│   │   ├── auth/AuthModal.jsx        # Authentication modal & guest mode
│   │   ├── study/
│   │   │   ├── QuizPlayer.jsx         # Interactive examination quiz
│   │   │   ├── FlashcardViewer.jsx    # 3D interactive flip card viewer
│   │   │   ├── KeyConceptsList.jsx    # Multilingual concept glossary
│   │   │   └── ResourceDrawer.jsx     # Multi-format ingestion & SSRF guard
│   │   ├── ui/                        # Reusable shadcn/ui components (JSX)
│   │   └── Navigation.jsx             # Top bar navigation & user status
│   ├── context/AuthContext.jsx        # Supabase auth state & isolation
│   ├── lib/api.js                     # Unified API client & offline store
│   ├── pages/
│   │   ├── StudyPage.jsx              # Central Smart Study 3-column workspace
│   │   ├── Home.jsx                   # Landing page
│   │   ├── OCRPage.jsx                # OCR extraction (preserved V1)
│   │   ├── TranslatePage.jsx          # Indian language translation (preserved V1)
│   │   ├── QnAPage.jsx                # Document Q&A (preserved V1)
│   │   └── TranslationHistory.jsx     # Translation history (preserved V1)
│   ├── App.jsx                        # Application root & routes
│   └── main.jsx                       # React entry point
├── supabase/
│   ├── functions/
│   │   ├── _shared/
│   │   │   ├── chunker.js             # Recursive character chunker
│   │   │   ├── embeddings.js          # Hugging Face 384-dim vector generator
│   │   │   ├── security.js            # SSRF protection & web scraper
│   │   │   └── cors.js                # CORS headers
│   │   ├── process-resource/index.js  # Document ingestion & embedding worker
│   │   ├── rag-chat/index.js          # Vector search, citations & follow-ups
│   │   ├── study-tools/index.js       # Summarize, Explain, Quiz, Flashcards
│   │   ├── ocr/index.js               # Gemini vision OCR
│   │   └── translate/index.js         # Multilingual translation
│   └── migrations/
│       ├── 20251019142952_*.sql       # V1 Translation history schema
│       └── 20261011000000_*.sql       # V2 pgvector, sessions & RLS schema
├── tests/
│   ├── chunker.test.js                # Chunker test suite
│   ├── embeddings.test.js             # Vector embeddings & similarity tests
│   ├── security.test.js               # SSRF security tests
│   └── study_tools.test.js            # Quiz & flashcard schema tests
├── backend-server.js                  # Deno Oak API server (JavaScript)
├── server.js                          # Node.js API server (JavaScript)
├── vite.config.js                     # Vite build configuration (JavaScript)
├── tailwind.config.js                 # Tailwind CSS configuration (JavaScript)
├── eslint.config.js                   # ESLint configuration (JavaScript)
├── ARCHITECTURE.md                    # Detailed system architecture document
└── MIGRATION.md                       # Complete TypeScript to JavaScript migration record
```

---

## 📜 License
MIT License. Built for accessible, multilingual education.
=======
# Edu-Lang-2.0
Second Edition Application 
>>>>>>> 98a0e0fd4bf5f1ffc17ed9c84eec3a2ebef6a10f
