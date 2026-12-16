import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card.jsx";
import { Button } from "@/components/ui/button.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { ChevronLeft, ChevronRight, Shuffle, RotateCcw, Lightbulb, Check, Sparkles } from "lucide-react";

export const FlashcardViewer = ({ flashcardData }) => {
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [knownCards, setKnownCards] = useState(new Set());

  useEffect(() => {
    if (flashcardData?.cards) {
      setCards(flashcardData.cards);
      setCurrentIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      setKnownCards(new Set());
    }
  }, [flashcardData]);

  if (!cards || cards.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No flashcards generated yet. Click "Generate Flashcards" above to create a revision deck.
      </div>
    );
  }

  const current = cards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleShuffle = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  };

  const toggleKnown = (cardId) => {
    setKnownCards(prev => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        next.add(cardId);
      }
      return next;
    });
  };

  const isKnown = knownCards.has(current.id || currentIndex);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Top Header & Progress */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-2.5 py-0.5">
            Card {currentIndex + 1} of {cards.length}
          </Badge>
          {current.category && (
            <Badge variant="secondary" className="text-xs">
              {current.category}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            Mastered: {knownCards.size} / {cards.length}
          </span>
          <Button variant="ghost" size="sm" onClick={handleShuffle} title="Shuffle Deck">
            <Shuffle className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* 3D Flip Card Container */}
      <div
        className="w-full h-80 cursor-pointer select-none perspective-1000"
        onClick={() => setIsFlipped(!isFlipped)}
      >
        <div
          className={`relative w-full h-full duration-500 rounded-2xl transition-all border shadow-lg flex flex-col justify-between p-8 text-center bg-card ${
            isFlipped
              ? "bg-gradient-to-br from-primary/10 via-card to-purple-500/10 border-primary/40 ring-1 ring-primary/30"
              : "hover:border-primary/50 hover:shadow-xl"
          }`}
        >
          {/* Card Top Label */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="uppercase tracking-wider font-semibold">
              {isFlipped ? "Answer / Explanation" : "Question / Concept"}
            </span>
            <span className="text-[11px] bg-muted px-2 py-0.5 rounded-full">
              Click to Flip
            </span>
          </div>

          {/* Card Main Body */}
          <div className="my-auto flex flex-col items-center justify-center space-y-3">
            <p className={`text-xl sm:text-2xl font-bold leading-relaxed ${isFlipped ? "text-primary" : "text-foreground"}`}>
              {isFlipped ? current.back : current.front}
            </p>

            {!isFlipped && showHint && current.hint && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs max-w-md animate-in fade-in">
                💡 Hint: {current.hint}
              </div>
            )}
          </div>

          {/* Card Bottom Actions */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            {!isFlipped && current.hint ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHint(!showHint);
                }}
                className="hover:text-primary flex items-center gap-1 transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                {showHint ? "Hide Hint" : "Show Hint"}
              </button>
            ) : <span />}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleKnown(current.id || currentIndex);
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors border ${
                isKnown
                  ? "bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-300"
                  : "hover:bg-muted border-border"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {isKnown ? "Mastered" : "Mark as Mastered"}
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between pt-2">
        <Button variant="outline" size="sm" onClick={handlePrev} className="gap-1">
          <ChevronLeft className="w-4 h-4" />
          Previous
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setIsFlipped(!isFlipped)}
          className="gap-1 text-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Flip Card (Space)
        </Button>

        <Button variant="outline" size="sm" onClick={handleNext} className="gap-1">
          Next
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default FlashcardViewer;
