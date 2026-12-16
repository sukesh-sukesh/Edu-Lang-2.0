import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.jsx";
import { Input } from "@/components/ui/input.jsx";
import { Button } from "@/components/ui/button.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { Search, Copy, Check, Languages, Sparkles, BookOpen } from "lucide-react";
import { performTranslation } from "@/lib/api.js";
import { useToast } from "@/hooks/use-toast.js";

export const KeyConceptsList = ({ conceptsData }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [translatingIndex, setTranslatingIndex] = useState(null);
  const [translatedDefinitions, setTranslatedDefinitions] = useState({});
  const { toast } = useToast();

  const concepts = conceptsData?.concepts || [];

  if (concepts.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No key concepts extracted yet. Click "Extract Key Concepts" to index core terminology and definitions.
      </div>
    );
  }

  const filtered = concepts.filter((c) =>
    c.term?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.definition?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: "Copied!", description: "Concept copied to clipboard" });
  };

  const handleTranslateConcept = async (index, definition) => {
    setTranslatingIndex(index);
    try {
      const res = await performTranslation({
        text: definition,
        sourceLanguage: "English",
        targetLanguage: "Hindi (हिंदी)",
      });
      setTranslatedDefinitions(prev => ({
        ...prev,
        [index]: res.translatedText,
      }));
      toast({
        title: "Translated to Hindi",
        description: "Definition translated successfully",
      });
    } catch (err) {
      toast({
        title: "Translation error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setTranslatingIndex(null);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search concepts, formulas, terminology..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Concept Cards */}
      <div className="grid gap-4">
        {filtered.map((item, index) => {
          const isTranslated = !!translatedDefinitions[index];

          return (
            <Card key={index} className="border hover:border-primary/40 transition-all shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                      {index + 1}
                    </span>
                    <CardTitle className="text-lg font-bold text-foreground">
                      {item.term}
                    </CardTitle>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleTranslateConcept(index, item.definition)}
                      disabled={translatingIndex === index}
                      title="Translate to Hindi"
                      className="h-8 px-2 text-xs gap-1"
                    >
                      <Languages className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="hidden sm:inline">Translate</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(index, `${item.term}: ${item.definition}`)}
                      className="h-8 px-2"
                    >
                      {copiedId === index ? (
                        <Check className="w-3.5 h-3.5 text-green-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-0 text-sm">
                <div>
                  <p className="text-foreground leading-relaxed">
                    {item.definition}
                  </p>
                  {isTranslated && (
                    <div className="mt-2 p-2.5 rounded-md bg-accent/20 border border-accent/30 text-xs text-foreground animate-in fade-in">
                      <span className="font-semibold text-accent-foreground block mb-0.5">🇮🇳 हिंदी अनुवाद:</span>
                      {translatedDefinitions[index]}
                    </div>
                  )}
                </div>

                {item.importance && (
                  <div className="p-2.5 rounded-lg bg-muted/60 text-xs text-muted-foreground border border-border/40">
                    <span className="font-semibold text-foreground mr-1.5">⚡ Why it matters:</span>
                    {item.importance}
                  </div>
                )}

                {item.example && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span><strong className="text-foreground">Example:</strong> {item.example}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default KeyConceptsList;
