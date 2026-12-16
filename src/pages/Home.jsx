import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.jsx";
import { Card, CardContent } from "@/components/ui/card.jsx";
import {
  Sparkles,
  ArrowRight,
  GraduationCap,
  MessageSquare,
  FileSpreadsheet,
  Lightbulb,
  HelpCircle,
  Layers,
  BookOpen,
  ScanText,
  Languages,
  ShieldCheck,
} from "lucide-react";
import Navigation from "@/components/Navigation.jsx";
import heroImage from "@/assets/hero-education.jpg";
import ocrIcon from "@/assets/ocr-icon.png";
import translateIcon from "@/assets/translate-icon.png";
import ragIcon from "@/assets/rag-icon.png";

const Home = () => {
  const tools = [
    {
      icon: MessageSquare,
      title: "Genuine RAG & Grounded Q&A",
      desc: "Retrieve precise answers with authorized Top-K vector search, inline citations, and follow-ups.",
      link: "/study",
      badge: "Core Feature",
    },
    {
      icon: HelpCircle,
      title: "Interactive Examination Quizzes",
      desc: "Dynamic multiple-choice questions with answer checks, scoring, and instant explanations.",
      link: "/study",
      badge: "Active Recall",
    },
    {
      icon: Layers,
      title: "Spaced Repetition Flashcards",
      desc: "3D flip cards with question prompts, answers, hints, and mastery tracking.",
      link: "/study",
      badge: "Revision Deck",
    },
    {
      icon: FileSpreadsheet,
      title: "Executive Summarizer",
      desc: "Extract key takeaways, core sections, and actionable high-level overviews.",
      link: "/study",
      badge: "Time Saver",
    },
    {
      icon: Lightbulb,
      title: "Intuitive Explainer (ELI5)",
      desc: "Break down complex topics into simple analogies and step-by-step logic.",
      link: "/study",
      badge: "Conceptual",
    },
    {
      icon: Languages,
      title: "Multilingual Indian Languages",
      desc: "Instantly translate study notes, definitions, and quizzes into Hindi, Tamil, Telugu, and more.",
      link: "/translate",
      badge: "Accessible",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-secondary/10 flex flex-col">
      <Navigation />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-8 pb-16 md:py-20 border-b">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-purple-600/5 pointer-events-none" />
        <div className="container mx-auto px-4 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold text-primary uppercase tracking-wider">
                  EduLang 2.0 • AI-Powered Multilingual Learning
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                Master Any Subject with{" "}
                <span className="bg-gradient-to-r from-primary via-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Smart Study & RAG
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
                Upload PDFs, lecture slides, images with OCR, or public web links. Ask questions grounded in your materials, generate interactive quizzes, study with 3D flashcards, and translate into Indian languages.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link to="/study">
                  <Button size="lg" className="gap-2 shadow-lg hover:shadow-xl transition-all">
                    Open Smart Study Workspace
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link to="/ocr">
                  <Button size="lg" variant="outline" className="gap-2">
                    <ScanText className="w-4 h-4" />
                    Extract Text (OCR)
                  </Button>
                </Link>
              </div>

              {/* Security & RAG badges */}
              <div className="flex items-center gap-6 pt-4 text-xs text-muted-foreground border-t">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-green-500" /> SSRF Protected Ingestion
                </span>
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-primary" /> Open-Source Embeddings
                </span>
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-purple-500" /> RLS Data Isolation
                </span>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-purple-600/20 to-transparent blur-3xl -z-10" />
              <img
                src={heroImage}
                alt="EduLang 2.0 Platform"
                className="rounded-2xl shadow-2xl border w-full object-cover max-h-[460px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="container mx-auto px-4 py-16 flex-1">
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold tracking-tight mb-3">
            Comprehensive Smart Study Suite
          </h2>
          <p className="text-sm text-muted-foreground">
            Six purpose-built learning tools powered by Hugging Face open-source embeddings, Supabase pgvector, and Google Gemini AI.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tools.map((t, idx) => {
            const IconComp = t.icon;
            return (
              <Link key={idx} to={t.link} className="block group">
                <Card className="h-full border hover:border-primary/50 transition-all duration-300 hover:shadow-lg flex flex-col justify-between">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                        <IconComp className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground uppercase">
                        {t.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                        {t.title}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        {t.desc}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center text-xs font-semibold text-primary gap-1">
                      Explore Tool <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-6 bg-card/40 text-center text-xs text-muted-foreground">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-primary" />
            <span className="font-semibold text-foreground">EduLang 2.0</span>
            <span>• Multilingual Educational AI Platform</span>
          </div>
          <div className="flex items-center gap-4 text-muted-foreground">
            <Link to="/study" className="hover:underline">Smart Study</Link>
            <Link to="/ocr" className="hover:underline">OCR</Link>
            <Link to="/translate" className="hover:underline">Translate</Link>
            <Link to="/history" className="hover:underline">History</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
