import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, Loader2, Copy, Check } from "lucide-react";
import Navigation from "@/components/Navigation";
import { useToast } from "@/hooks/use-toast";
import { performTranslation } from "@/lib/api.js";
import { useAuth } from "@/context/AuthContext.jsx";

const TranslatePage = () => {
  const { user } = useAuth();
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("hi");
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const languages = [
    { code: "en", name: "English" },
    { code: "hi", name: "Hindi (\u0939\u093F\u0902\u0926\u0940)" },
    { code: "ta", name: "Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)" },
    { code: "te", name: "Telugu (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41)" },
    { code: "bn", name: "Bengali (\u09AC\u09BE\u0982\u09B2\u09BE)" },
    { code: "mr", name: "Marathi (\u092E\u0930\u093E\u0920\u0940)" },
    { code: "gu", name: "Gujarati (\u0A97\u0AC1\u0A9C\u0AB0\u0ABE\u0AA4\u0AC0)" },
    { code: "kn", name: "Kannada (\u0C95\u0CA8\u0CCD\u0CA8\u0CA1)" }
  ];
  const handleTranslate = async () => {
    if (!sourceText.trim()) {
      toast({
        title: "No text to translate",
        description: "Please enter some text first",
        variant: "destructive"
      });
      return;
    }
    setIsLoading(true);
    try {
      const sourceLanguage = languages.find((l) => l.code === sourceLang)?.name || "English";
      const targetLanguage = languages.find((l) => l.code === targetLang)?.name || "Hindi";
      const data = await performTranslation({
        text: sourceText,
        sourceLanguage,
        targetLanguage,
        userId: user?.id || null,
      });
      setTranslatedText(data.translatedText || "");
      toast({
        title: "Translation complete",
        description: "Your text has been translated"
      });
    } catch (error) {
      console.error("Translation error:", error);
      toast({
        title: "Translation failed",
        description: error instanceof Error ? error.message : "Failed to translate text",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };
  const handleCopy = () => {
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2e3);
    toast({
      title: "Copied to clipboard",
      description: "Translation copied successfully"
    });
  };
  return <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20"><Navigation /><div className="container mx-auto px-4 py-8"><div className="max-w-5xl mx-auto"><div className="mb-8"><h1 className="text-3xl md:text-4xl font-bold mb-3">
              Smart Translation
            </h1><p className="text-muted-foreground">
              Translate educational content across multiple Indian languages
            </p></div><div className="grid md:grid-cols-2 gap-6"><Card><CardHeader><CardTitle>Source Text</CardTitle><CardDescription><Select value={sourceLang} onValueChange={setSourceLang}><SelectTrigger className="w-full mt-2"><SelectValue /></SelectTrigger><SelectContent>{languages.map((lang) => <SelectItem key={lang.code} value={lang.code}>{lang.name}</SelectItem>)}</SelectContent></Select></CardDescription></CardHeader><CardContent><Textarea
    value={sourceText}
    onChange={(e) => setSourceText(e.target.value)}
    placeholder="Enter text to translate..."
    className="min-h-[300px] resize-none"
  /></CardContent></Card><Card><CardHeader><CardTitle className="flex items-center justify-between"><span>Translation</span>{translatedText && <Button
    variant="ghost"
    size="sm"
    onClick={handleCopy}
    className="gap-2"
  >{copied ? <><Check className="w-4 h-4" />
                          Copied
                        </> : <><Copy className="w-4 h-4" />
                          Copy
                        </>}</Button>}</CardTitle><CardDescription><Select value={targetLang} onValueChange={setTargetLang}><SelectTrigger className="w-full mt-2"><SelectValue /></SelectTrigger><SelectContent>{languages.map((lang) => <SelectItem key={lang.code} value={lang.code}>{lang.name}</SelectItem>)}</SelectContent></Select></CardDescription></CardHeader><CardContent><Textarea
    value={translatedText}
    readOnly
    placeholder="Translation will appear here..."
    className="min-h-[300px] resize-none bg-muted/50"
  /></CardContent></Card></div><div className="flex justify-center mt-6"><Button
    onClick={handleTranslate}
    disabled={isLoading || !sourceText.trim()}
    size="lg"
    className="gap-2"
  >{isLoading ? <><Loader2 className="w-4 h-4 animate-spin" />
                  Translating...
                </> : <>
                  Translate
                  <ArrowRight className="w-4 h-4" /></>}</Button></div></div></div></div>;
};
var stdin_default = TranslatePage;
export {
  stdin_default as default
};
