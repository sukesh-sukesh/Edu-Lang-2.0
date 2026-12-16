import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation.jsx";
import QuizPlayer from "@/components/study/QuizPlayer.jsx";
import FlashcardViewer from "@/components/study/FlashcardViewer.jsx";
import KeyConceptsList from "@/components/study/KeyConceptsList.jsx";
import ResourceDrawer from "@/components/study/ResourceDrawer.jsx";
import AuthModal from "@/components/auth/AuthModal.jsx";

import { Button } from "@/components/ui/button.jsx";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card.jsx";
import { Input } from "@/components/ui/input.jsx";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog.jsx";

import {
  MessageSquare,
  FileSpreadsheet,
  Lightbulb,
  HelpCircle,
  Layers,
  BookOpen,
  Send,
  Loader2,
  Plus,
  Trash2,
  Edit2,
  Check,
  Languages,
  Copy,
  AlertCircle,
  ExternalLink,
  Sparkles,
  Search,
  FolderOpen,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

import {
  fetchStudySessions,
  createStudySession,
  updateStudySession,
  deleteStudySession,
  fetchSessionResources,
  fetchSessionMessages,
  saveSessionMessage,
  fetchSessionArtifacts,
  saveSessionArtifact,
  askRagQuestion,
  runStudyTool,
  performTranslation,
} from "@/lib/api.js";
import { useAuth } from "@/context/AuthContext.jsx";
import { useToast } from "@/hooks/use-toast.js";

const StudyPage = () => {
  const { user, isGuest } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionResources, setSessionResources] = useState([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);

  // New session dialog
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);

  // Rename session state
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameTitle, setRenameTitle] = useState("");

  // Mode tab state: 'ask' | 'summarize' | 'explain' | 'quiz' | 'flashcards' | 'key_concepts'
  const [activeTab, setActiveTab] = useState("ask");

  // RAG Chat state
  const [query, setQuery] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Study Tools state
  const [toolLoading, setToolLoading] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [explainData, setExplainData] = useState(null);
  const [explainConcept, setExplainConcept] = useState("");
  const [quizData, setQuizData] = useState(null);
  const [flashcardData, setFlashcardData] = useState(null);
  const [conceptsData, setConceptsData] = useState(null);

  // Auth modal
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Active citation popover
  const [activeCitation, setActiveCitation] = useState(null);

  // Translation popover
  const [translatedMessages, setTranslatedMessages] = useState({});
  const [translatingMsgId, setTranslatingMsgId] = useState(null);

  // 1. Initial Load of Sessions
  useEffect(() => {
    loadSessions();
  }, [user]);

  const loadSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const data = await fetchStudySessions(user?.id || null);
      if (data && data.length > 0) {
        setSessions(data);
        setActiveSession(data[0]);
      } else {
        // Create initial default session
        const init = await createStudySession({
          title: "Introduction to Biology & Life Sciences",
          description: "Default workspace for study and exploration",
          userId: user?.id || null,
        });
        setSessions([init]);
        setActiveSession(init);
      }
    } catch (err) {
      console.error("Error loading sessions:", err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  // 2. Load Resources, Messages, and Artifacts whenever active session changes
  useEffect(() => {
    if (activeSession?.id) {
      loadResources(activeSession.id);
      loadSessionData(activeSession);
    }
  }, [activeSession?.id]);

  const loadSessionData = async (session) => {
    try {
      // Load persisted messages
      const msgs = await fetchSessionMessages(session.id);
      if (msgs && msgs.length > 0) {
        setChatMessages(msgs);
      } else {
        setChatMessages([
          {
            id: "welcome",
            role: "assistant",
            content: `Welcome to **${session.title}**! Ask questions about your materials, or switch to Summarize, Explain, Quiz, Flashcards, or Key Concepts using the tabs above.`,
            citations: [],
            followUpSuggestions: [
              "What are the main topics in this session?",
              "Can you explain the core concepts simply?",
              "Generate a practice quiz for me.",
            ],
          },
        ]);
      }

      // Load persisted artifacts
      const artifacts = await fetchSessionArtifacts(session.id);
      setSummaryData(artifacts.summary || null);
      setExplainData(artifacts.explain || null);
      setQuizData(artifacts.quiz || null);
      setFlashcardData(artifacts.flashcards || null);
      setConceptsData(artifacts.key_concepts || null);
    } catch (err) {
      console.error("Error loading session data:", err);
    }
  };

  const loadResources = async (sessionId) => {
    try {
      const res = await fetchSessionResources(sessionId);
      setSessionResources(res || []);
    } catch (err) {
      console.error("Failed to load session resources:", err);
    }
  };

  // Create Session
  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!newSessionTitle.trim()) return;

    try {
      const created = await createStudySession({
        title: newSessionTitle.trim(),
        userId: user?.id || null,
      });
      setSessions((prev) => [created, ...prev]);
      setActiveSession(created);
      setNewSessionTitle("");
      setIsNewSessionOpen(false);
      toast({ title: "Session created", description: created.title });
    } catch (err) {
      toast({ title: "Failed to create session", description: err.message, variant: "destructive" });
    }
  };

  // Rename Session
  const handleRenameSession = async () => {
    if (!renameTitle.trim() || !activeSession) return;
    try {
      const updated = await updateStudySession(activeSession.id, { title: renameTitle.trim() });
      if (updated) {
        setSessions((prev) => prev.map((s) => (s.id === activeSession.id ? updated : s)));
        setActiveSession(updated);
      }
      setIsRenaming(false);
      toast({ title: "Session renamed" });
    } catch (err) {
      toast({ title: "Rename failed", description: err.message, variant: "destructive" });
    }
  };

  // Delete Session
  const handleDeleteSession = async (sessionId) => {
    try {
      await deleteStudySession(sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      setActiveSession(remaining[0] || null);
      toast({ title: "Session deleted" });
    } catch (err) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
  };

  // Handle RAG Ask Question
  const handleSendChat = async (questionText = query) => {
    const q = questionText?.trim();
    if (!q || isChatLoading) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date().toISOString(),
    };

    setChatMessages((prev) => [...prev, userMessage]);
    setQuery("");
    setIsChatLoading(true);

    if (activeSession?.id) {
      saveSessionMessage(activeSession.id, userMessage, user?.id || null);
    }

    try {
      const fullDocText = sessionResources.map((r) => r.raw_text || "").filter(Boolean).join("\n\n");
      const res = await askRagQuestion({
        question: q,
        sessionId: activeSession?.id,
        userId: user?.id || null,
        history: chatMessages.slice(-4),
        documentText: fullDocText,
      });

      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: res.answer,
        citations: res.citations || [],
        followUpSuggestions: res.followUpSuggestions || [],
        insufficientEvidence: res.insufficientEvidence,
        isGrounded: res.isGrounded,
      };

      setChatMessages((prev) => [...prev, assistantMessage]);
      if (activeSession?.id) {
        saveSessionMessage(activeSession.id, assistantMessage, user?.id || null);
      }
    } catch (err) {
      toast({
        title: "Query failed",
        description: err.message,
        variant: "destructive",
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sorry, I encountered an issue retrieving an answer. Please verify your document or try again.",
          isError: true,
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Translate Message to Hindi
  const handleTranslateMessage = async (msgId, text) => {
    setTranslatingMsgId(msgId);
    try {
      const res = await performTranslation({
        text,
        sourceLanguage: "English",
        targetLanguage: "Hindi (हिंदी)",
      });
      setTranslatedMessages((prev) => ({
        ...prev,
        [msgId]: res.translatedText,
      }));
      toast({ title: "Translated to Hindi" });
    } catch (err) {
      toast({ title: "Translation failed", description: err.message, variant: "destructive" });
    } finally {
      setTranslatingMsgId(null);
    }
  };

  // Study Tools Trigger
  const handleTriggerTool = async (type, extraParam = "") => {
    setToolLoading(true);
    try {
      const fullDocText = sessionResources.map((r) => r.raw_text || "").filter(Boolean).join("\n\n");
      const res = await runStudyTool({
        toolType: type,
        sessionId: activeSession?.id,
        userId: user?.id || null,
        conceptOrTopic: extraParam,
        documentText: fullDocText,
      });

      if (type === "summarize") setSummaryData(res.data);
      if (type === "explain") setExplainData(res.data);
      if (type === "quiz") setQuizData(res.data);
      if (type === "flashcards") setFlashcardData(res.data);
      if (type === "key_concepts") setConceptsData(res.data);

      if (activeSession?.id && res.data) {
        const artifactTitle = `${type.toUpperCase()} - ${activeSession.title || "Session"}`;
        saveSessionArtifact(activeSession.id, type, artifactTitle, res.data, user?.id || null);
      }

      toast({
        title: `${type.toUpperCase()} generated!`,
        description: "Study artifact is ready and saved.",
      });
    } catch (err) {
      toast({
        title: "Generation error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setToolLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navigation />

      {/* Main 3-Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* ================= COLUMN 1: SESSIONS SIDEBAR ================= */}
        <aside className="w-64 border-r bg-card/60 hidden md:flex flex-col p-4 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" /> Study Sessions
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 w-7 p-0"
              onClick={() => setIsNewSessionOpen(true)}
              title="Create new session"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {isLoadingSessions ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" />
                Loading sessions...
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No sessions yet.
              </div>
            ) : (
              sessions.map((s) => {
                const isActive = activeSession?.id === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => setActiveSession(s)}
                    className={`w-full text-left p-2.5 rounded-lg text-xs transition-all flex items-center justify-between group cursor-pointer ${
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "hover:bg-muted text-foreground"
                    }`}
                  >
                    <span className="truncate flex-1 pr-1">{s.title}</span>
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-primary-foreground shrink-0" />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* User/Guest Profile Status */}
          <div className="pt-4 border-t mt-auto text-xs">
            {user ? (
              <div className="p-2.5 rounded-lg bg-muted/50 border space-y-1">
                <p className="font-semibold text-foreground truncate">{user.email}</p>
                <p className="text-[10px] text-muted-foreground">Logged in • RLS Protected</p>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 space-y-1.5">
                <p className="font-semibold text-xs text-primary">Guest Workspace</p>
                <p className="text-[10px] text-muted-foreground">Sign in to save your sessions across devices.</p>
                <Button
                  size="sm"
                  className="w-full h-7 text-xs"
                  onClick={() => setIsAuthOpen(true)}
                >
                  Sign In / Register
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* ================= COLUMN 2: MAIN STUDY STAGE ================= */}
        <main className="flex-1 flex flex-col overflow-hidden bg-background">
          {/* Active Session Title Bar */}
          <header className="px-6 py-3.5 border-b bg-card/40 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 overflow-hidden">
              {isRenaming ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={renameTitle}
                    onChange={(e) => setRenameTitle(e.target.value)}
                    className="h-8 text-sm"
                    autoFocus
                  />
                  <Button size="sm" className="h-8 px-2" onClick={handleRenameSession}>
                    <Check className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2"
                    onClick={() => setIsRenaming(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-hidden">
                  <h1 className="text-lg font-bold text-foreground truncate">
                    {activeSession?.title || "Study Session"}
                  </h1>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setRenameTitle(activeSession?.title || "");
                      setIsRenaming(true);
                    }}
                    title="Rename session"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="outline" className="hidden sm:inline-flex text-xs">
                {sessionResources.length} Materials
              </Badge>
              {activeSession && sessions.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs text-destructive hover:bg-destructive/10"
                  onClick={() => handleDeleteSession(activeSession.id)}
                  title="Delete this session"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  Delete
                </Button>
              )}
            </div>
          </header>

          {/* Mode Selector Navigation Tabs */}
          <div className="px-6 pt-3 border-b bg-card/20 shrink-0">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid grid-cols-6 h-9 p-1">
                <TabsTrigger value="ask" className="text-xs gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask RAG</span>
                </TabsTrigger>
                <TabsTrigger value="summarize" className="text-xs gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Summarize</span>
                </TabsTrigger>
                <TabsTrigger value="explain" className="text-xs gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Explain</span>
                </TabsTrigger>
                <TabsTrigger value="quiz" className="text-xs gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Quiz</span>
                </TabsTrigger>
                <TabsTrigger value="flashcards" className="text-xs gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Flashcards</span>
                </TabsTrigger>
                <TabsTrigger value="key_concepts" className="text-xs gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Concepts</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Tab Content Panes */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* TAB 1: ASK (GENUINE RAG CHAT) */}
            {activeTab === "ask" && (
              <div className="max-w-3xl mx-auto flex flex-col h-full space-y-4">
                {/* Messages List */}
                <div className="flex-1 space-y-4 overflow-y-auto pr-2 min-h-[350px]">
                  {chatMessages.map((msg) => {
                    const isUser = msg.role === "user";
                    const isTranslated = !!translatedMessages[msg.id];

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl p-4 text-sm shadow-xs ${
                            isUser
                              ? "bg-primary text-primary-foreground rounded-br-none"
                              : msg.insufficientEvidence
                              ? "bg-amber-500/10 border border-amber-500/30 text-foreground rounded-bl-none"
                              : "bg-card border rounded-bl-none text-foreground"
                          }`}
                        >
                          {/* Insufficient Evidence Warning Banner */}
                          {msg.insufficientEvidence && (
                            <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 font-semibold mb-2">
                              <AlertCircle className="w-4 h-4 shrink-0" />
                              Insufficient Evidence in Resources
                            </div>
                          )}

                          {/* Message Content */}
                          <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>

                          {/* Translated text if available */}
                          {isTranslated && (
                            <div className="mt-3 p-3 rounded-lg bg-accent/20 border border-accent/40 text-xs text-foreground">
                              <span className="font-semibold text-accent-foreground block mb-1">
                                🇮🇳 हिंदी अनुवाद:
                              </span>
                              {translatedMessages[msg.id]}
                            </div>
                          )}

                          {/* Citations Badges */}
                          {msg.citations && msg.citations.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-border/50 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                                Verified Sources:
                              </span>
                              {msg.citations.map((c, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => setActiveCitation(c)}
                                  className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 hover:bg-primary/20 text-primary font-medium flex items-center gap-1 border border-primary/20 transition-colors"
                                >
                                  {c.citationId} {c.resourceTitle} ({(c.similarity * 100).toFixed(0)}%)
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Assistant Message Actions (Translate to Hindi & Copy) */}
                          {!isUser && (
                            <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-end gap-2 text-xs">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                                onClick={() => handleTranslateMessage(msg.id, msg.content)}
                                disabled={translatingMsgId === msg.id}
                              >
                                <Languages className="w-3 h-3" />
                                {translatingMsgId === msg.id ? "Translating..." : "Translate"}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  navigator.clipboard.writeText(msg.content);
                                  toast({ title: "Copied answer to clipboard" });
                                }}
                              >
                                <Copy className="w-3 h-3" />
                                Copy
                              </Button>
                            </div>
                          )}
                        </div>

                        {/* Clickable Follow-up Question Chips */}
                        {!isUser && msg.followUpSuggestions && msg.followUpSuggestions.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5 max-w-[85%]">
                            {msg.followUpSuggestions.map((fu, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSendChat(fu)}
                                className="text-xs px-2.5 py-1 rounded-full bg-muted/80 hover:bg-primary/10 hover:text-primary text-muted-foreground border transition-all text-left"
                              >
                                💡 {fu}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {isChatLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground p-3 rounded-xl bg-card border w-fit">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      Searching document embeddings and formulating answer...
                    </div>
                  )}
                </div>

                {/* Input Query Bar */}
                <div className="pt-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Ask any question about your study materials..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                      disabled={isChatLoading}
                      className="h-11 shadow-xs"
                    />
                    <Button
                      onClick={() => handleSendChat()}
                      disabled={!query.trim() || isChatLoading}
                      className="h-11 px-5 shadow-xs gap-1.5"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Ask</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SUMMARIZE */}
            {activeTab === "summarize" && (
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="flex items-center justify-between p-4 rounded-xl bg-card border">
                  <div>
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-primary" />
                      Executive Summary & Key Takeaways
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Distills session materials into core highlights and takeaways
                    </p>
                  </div>
                  <Button
                    onClick={() => handleTriggerTool("summarize")}
                    disabled={toolLoading}
                    className="gap-2"
                  >
                    {toolLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Summary
                      </>
                    )}
                  </Button>
                </div>

                {summaryData ? (
                  <div className="space-y-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                          Executive Overview
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm leading-relaxed text-foreground">
                          {summaryData.executiveSummary}
                        </p>
                      </CardContent>
                    </Card>

                    {summaryData.keyTakeaways && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Key Takeaways
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {summaryData.keyTakeaways.map((item, i) => (
                              <li key={i} className="text-sm flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-16 text-muted-foreground text-sm">
                    Click "Generate Summary" to extract core insights from your uploaded session materials.
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: EXPLAIN (ELI5) */}
            {activeTab === "explain" && (
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="p-4 rounded-xl bg-card border space-y-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-500" />
                        Intuitive Concept Explainer
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Breaks down complicated concepts into simple analogies and steps
                      </p>
                    </div>
                    <Button
                      onClick={() => handleTriggerTool("explain", explainConcept)}
                      disabled={toolLoading}
                      className="gap-2 shrink-0"
                    >
                      {toolLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Explaining...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Explain Concept
                        </>
                      )}
                    </Button>
                  </div>
                  <Input
                    placeholder="Specific concept or topic to explain (leave blank for overall concept)..."
                    value={explainConcept}
                    onChange={(e) => setExplainConcept(e.target.value)}
                    className="text-xs h-9"
                  />
                </div>

                {explainData ? (
                  <div className="space-y-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold text-primary">
                          Simplified Explanation (ELI5)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm leading-relaxed text-foreground">
                          {explainData.simpleExplanation}
                        </p>
                      </CardContent>
                    </Card>

                    {explainData.analogy && (
                      <Card className="bg-amber-500/5 border-amber-500/20">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                            <Lightbulb className="w-4 h-4" /> Real-World Analogy
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm leading-relaxed text-foreground italic">
                            "{explainData.analogy}"
                          </p>
                        </CardContent>
                      </Card>
                    )}

                    {explainData.stepByStep && explainData.stepByStep.length > 0 && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-semibold">Step-by-Step Breakdown</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {explainData.stepByStep.map((s, i) => (
                            <div key={i} className="flex items-start gap-3 text-sm">
                              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0">
                                {s.step || i + 1}
                              </span>
                              <div>
                                <p className="font-semibold text-foreground">{s.title}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{s.detail}</p>
                              </div>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-16 text-muted-foreground text-sm">
                    Enter a concept above or click "Explain Concept" to generate beginner-friendly breakdowns.
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: QUIZ GENERATOR */}
            {activeTab === "quiz" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-xl bg-card border max-w-3xl mx-auto">
                  <div>
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-primary" />
                      Active Recall Examination Quiz
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Generates dynamic multiple-choice questions grounded in your session content
                    </p>
                  </div>
                  <Button
                    onClick={() => handleTriggerTool("quiz")}
                    disabled={toolLoading}
                    className="gap-2"
                  >
                    {toolLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Quiz...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Practice Quiz
                      </>
                    )}
                  </Button>
                </div>

                <QuizPlayer
                  quizData={quizData}
                  onRetake={() => handleTriggerTool("quiz")}
                />
              </div>
            )}

            {/* TAB 5: FLASHCARDS */}
            {activeTab === "flashcards" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-xl bg-card border max-w-2xl mx-auto">
                  <div>
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <Layers className="w-4 h-4 text-primary" />
                      Spaced Repetition Flashcard Decks
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Review terminology, definitions, and questions with 3D flip cards
                    </p>
                  </div>
                  <Button
                    onClick={() => handleTriggerTool("flashcards")}
                    disabled={toolLoading}
                    className="gap-2"
                  >
                    {toolLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Deck...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Flashcards
                      </>
                    )}
                  </Button>
                </div>

                <FlashcardViewer flashcardData={flashcardData} />
              </div>
            )}

            {/* TAB 6: KEY CONCEPTS */}
            {activeTab === "key_concepts" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-xl bg-card border max-w-3xl mx-auto">
                  <div>
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-primary" />
                      Key Concepts & Multilingual Glossary
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Indexes essential definitions, formulas, and offers translation to Indian languages
                    </p>
                  </div>
                  <Button
                    onClick={() => handleTriggerTool("key_concepts")}
                    disabled={toolLoading}
                    className="gap-2"
                  >
                    {toolLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Indexing Concepts...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Extract Key Concepts
                      </>
                    )}
                  </Button>
                </div>

                <KeyConceptsList conceptsData={conceptsData} />
              </div>
            )}
          </div>
        </main>

        {/* ================= COLUMN 3: RESOURCE LIBRARY DRAWER ================= */}
        <aside className="w-80 border-l bg-card/40 hidden lg:flex flex-col p-4 shrink-0 overflow-y-auto">
          <ResourceDrawer
            sessionId={activeSession?.id}
            resources={sessionResources}
            onResourceAdded={(res) => setSessionResources((prev) => [res, ...prev])}
            onResourceDeleted={(id) => setSessionResources((prev) => prev.filter((r) => r.id !== id))}
          />
        </aside>
      </div>

      {/* New Session Dialog */}
      <Dialog open={isNewSessionOpen} onOpenChange={setIsNewSessionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Create Study Session</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSession} className="space-y-4 pt-2">
            <Input
              placeholder="e.g. Physics Chapter 4: Thermodynamics"
              value={newSessionTitle}
              onChange={(e) => setNewSessionTitle(e.target.value)}
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsNewSessionOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newSessionTitle.trim()}>
                Create Session
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Citation Inspection Modal */}
      <Dialog open={!!activeCitation} onOpenChange={() => setActiveCitation(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              Source Citation: {activeCitation?.resourceTitle}
            </DialogTitle>
          </DialogHeader>
          {activeCitation && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-2 rounded bg-muted/50 border">
                <span>Chunk Index: #{activeCitation.chunkIndex}</span>
                <Badge variant="outline">
                  Similarity: {(activeCitation.similarity * 100).toFixed(1)}%
                </Badge>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground mb-1">Grounded Excerpt:</p>
                <div className="p-3 rounded-lg bg-card border text-sm leading-relaxed whitespace-pre-wrap font-mono text-xs">
                  {activeCitation.snippet}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Auth Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
};

export default StudyPage;
