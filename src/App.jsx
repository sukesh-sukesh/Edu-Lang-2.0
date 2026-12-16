import { Toaster } from "@/components/ui/toaster.jsx";
import { Toaster as Sonner } from "@/components/ui/sonner.jsx";
import { TooltipProvider } from "@/components/ui/tooltip.jsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext.jsx";

// Pages
import Home from "./pages/Home.jsx";
import StudyPage from "./pages/StudyPage.jsx";
import OCRPage from "./pages/OCRPage.jsx";
import TranslatePage from "./pages/TranslatePage.jsx";
import QnAPage from "./pages/QnAPage.jsx";
import TranslationHistory from "./pages/TranslationHistory.jsx";
import NotFound from "./pages/NotFound.jsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/ocr" element={<OCRPage />} />
            <Route path="/translate" element={<TranslatePage />} />
            <Route path="/qna" element={<QnAPage />} />
            <Route path="/history" element={<TranslationHistory />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
