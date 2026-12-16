import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card.jsx";
import { Button } from "@/components/ui/button.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { CheckCircle2, XCircle, RotateCcw, Award, HelpCircle } from "lucide-react";

export const QuizPlayer = ({ quizData, onRetake }) => {
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);

  if (!quizData || !quizData.questions || quizData.questions.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No quiz questions available. Generate a quiz from your study materials to get started!
      </div>
    );
  }

  const { questions, title = "Smart Study Quiz" } = quizData;

  const handleSelectOption = (qIndex, optionIndex) => {
    if (showResults) return;
    setSelectedAnswers(prev => ({
      ...prev,
      [qIndex]: optionIndex,
    }));
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) {
        score++;
      }
    });
    return score;
  };

  const resetQuiz = () => {
    setSelectedAnswers({});
    setShowResults(false);
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const isComplete = answeredCount === questions.length;
  const score = calculateScore();
  const percentage = Math.round((score / questions.length) * 100);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header & Score Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-card border shadow-sm">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            {title}
          </h2>
          <p className="text-xs text-muted-foreground">
            {questions.length} questions • Test your comprehension
          </p>
        </div>

        {showResults ? (
          <div className="flex items-center gap-3">
            <Badge variant={percentage >= 70 ? "default" : "secondary"} className="text-sm px-3 py-1">
              Score: {score} / {questions.length} ({percentage}%)
            </Badge>
            <Button size="sm" variant="outline" onClick={resetQuiz} className="gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" />
              Retake
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Answered: {answeredCount} of {questions.length}
            </span>
            <Button
              size="sm"
              disabled={!isComplete}
              onClick={() => setShowResults(true)}
              className="shadow-sm"
            >
              Submit Quiz
            </Button>
          </div>
        )}
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {questions.map((q, qIndex) => {
          const selected = selectedAnswers[qIndex];
          const isCorrect = selected === q.correctIndex;

          return (
            <Card key={q.id || qIndex} className="overflow-hidden border transition-all">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground">
                    Question {qIndex + 1}
                  </span>
                  {showResults && (
                    <Badge variant={isCorrect ? "default" : "destructive"} className="gap-1">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3" /> Incorrect
                        </>
                      )}
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-base font-medium mt-1 leading-relaxed">
                  {q.question}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-2 pt-0">
                <div className="grid gap-2">
                  {q.options.map((option, optIndex) => {
                    let optionStyle = "border-border hover:border-primary/50 hover:bg-muted/50";

                    if (showResults) {
                      if (optIndex === q.correctIndex) {
                        optionStyle = "border-green-500 bg-green-500/10 text-green-700 dark:text-green-300 font-medium";
                      } else if (selected === optIndex) {
                        optionStyle = "border-destructive bg-destructive/10 text-destructive";
                      } else {
                        optionStyle = "opacity-60 border-border";
                      }
                    } else if (selected === optIndex) {
                      optionStyle = "border-primary bg-primary/10 text-primary font-medium shadow-sm";
                    }

                    return (
                      <button
                        key={optIndex}
                        type="button"
                        onClick={() => handleSelectOption(qIndex, optIndex)}
                        disabled={showResults}
                        className={`w-full text-left p-3 rounded-lg border text-sm transition-all flex items-center justify-between ${optionStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full border text-xs flex items-center justify-center font-bold uppercase shrink-0">
                            {String.fromCharCode(65 + optIndex)}
                          </span>
                          <span>{option}</span>
                        </div>
                        {showResults && optIndex === q.correctIndex && (
                          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                        )}
                        {showResults && selected === optIndex && optIndex !== q.correctIndex && (
                          <XCircle className="w-4 h-4 text-destructive shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation */}
                {showResults && q.explanation && (
                  <div className="mt-3 p-3 rounded-lg bg-muted/60 text-xs text-muted-foreground border border-border/50">
                    <p className="font-semibold text-foreground flex items-center gap-1.5 mb-1">
                      <HelpCircle className="w-3.5 h-3.5 text-primary" />
                      Explanation:
                    </p>
                    <p className="leading-relaxed">{q.explanation}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {showResults && (
        <div className="p-6 rounded-xl bg-card border text-center space-y-3 shadow-md">
          <h3 className="text-lg font-bold">
            {percentage >= 80 ? "🎉 Outstanding Mastery!" : percentage >= 50 ? "👍 Good Effort!" : "📖 Keep Studying!"}
          </h3>
          <p className="text-sm text-muted-foreground">
            You scored {score} out of {questions.length} ({percentage}%). Review the explanations above or retake the quiz.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={resetQuiz} variant="outline" className="gap-2">
              <RotateCcw className="w-4 h-4" />
              Retake Quiz
            </Button>
            {onRetake && (
              <Button onClick={onRetake} className="gap-2">
                Generate New Questions
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizPlayer;
