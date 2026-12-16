import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Upload, Send, Loader2, FileText } from "lucide-react";
import Navigation from "@/components/Navigation";
import { useToast } from "@/hooks/use-toast";
import { performOcr, callApi } from "@/lib/api.js";

const QnAPage = () => {
  const [document, setDocument] = useState(null);
  const [documentText, setDocumentText] = useState("");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessingDoc, setIsProcessingDoc] = useState(false);
  const { toast } = useToast();
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setDocument(file);
      setIsProcessingDoc(true);
      try {
        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            const base64Image = reader.result;
            const data = await performOcr(base64Image);
            setDocumentText(data.text || "");
            toast({
              title: "Document processed",
              description: `${file.name} is ready for questions`
            });
          } catch (innerErr) {
            toast({
              title: "Processing failed",
              description: innerErr.message || "Failed to process document",
              variant: "destructive"
            });
          } finally {
            setIsProcessingDoc(false);
          }
        };
        reader.readAsDataURL(file);
      } catch (error) {
        console.error("Document processing error:", error);
        toast({
          title: "Processing failed",
          description: "Failed to process document",
          variant: "destructive"
        });
        setIsProcessingDoc(false);
      }
    }
  };
  const handleAskQuestion = async () => {
    if (!document || !documentText) {
      toast({
        title: "No document uploaded",
        description: "Please upload a document first",
        variant: "destructive"
      });
      return;
    }
    if (!question.trim()) {
      toast({
        title: "No question entered",
        description: "Please enter a question",
        variant: "destructive"
      });
      return;
    }
    const userMessage = { role: "user", content: question };
    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");
    setIsLoading(true);
    try {
      const data = await callApi('/rag-qa', {
        question: userMessage.content,
        documentText
      });
      const assistantMessage = {
        role: "assistant",
        content: data.answer || "No answer generated."
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Q&A error:", error);
      toast({
        title: "Failed to get answer",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive"
      });
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  };
  return <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20"><Navigation /><div className="container mx-auto px-4 py-8"><div className="max-w-4xl mx-auto"><div className="mb-8"><h1 className="text-3xl md:text-4xl font-bold mb-3">
              Document Q&A
            </h1><p className="text-muted-foreground">
              Upload documents and ask questions to get intelligent answers
            </p></div><div className="space-y-6"><Card><CardHeader><CardTitle className="flex items-center gap-2"><Upload className="w-5 h-5 text-primary" />
                  Upload Document
                </CardTitle><CardDescription>
                  Upload a document to start asking questions
                </CardDescription></CardHeader><CardContent><div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors"><input
    type="file"
    accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg"
    onChange={handleFileChange}
    className="hidden"
    id="doc-upload"
    disabled={isProcessingDoc}
  /><label
    htmlFor="doc-upload"
    className="cursor-pointer flex flex-col items-center gap-2"
  >{isProcessingDoc ? <Loader2 className="w-10 h-10 text-primary animate-spin" /> : <FileText className="w-10 h-10 text-muted-foreground" />}<span className="text-sm text-muted-foreground">{isProcessingDoc ? "Processing document..." : document ? document.name : "Click to upload document"}</span><span className="text-xs text-muted-foreground">
                      PDF, images, DOC, DOCX up to 10MB
                    </span></label></div></CardContent></Card><Card className="min-h-[400px] flex flex-col"><CardHeader><CardTitle>Conversation</CardTitle><CardDescription>
                  Ask questions about your document
                </CardDescription></CardHeader><CardContent className="flex-1 flex flex-col"><div className="flex-1 space-y-4 mb-4 overflow-y-auto min-h-[250px] max-h-[400px]">{messages.length === 0 ? <div className="flex items-center justify-center h-full text-muted-foreground">
                      Upload a document and ask a question to get started
                    </div> : messages.map((message, index) => <div
    key={index}
    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
  ><div
    className={`max-w-[80%] rounded-lg p-4 ${message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}
  >{message.content}</div></div>)}{isLoading && <div className="flex justify-start"><div className="bg-muted rounded-lg p-4"><Loader2 className="w-5 h-5 animate-spin" /></div></div>}</div><div className="flex gap-2"><Input
    value={question}
    onChange={(e) => setQuestion(e.target.value)}
    onKeyPress={(e) => e.key === "Enter" && handleAskQuestion()}
    placeholder="Ask a question about your document..."
    disabled={!document || isLoading}
  /><Button
    onClick={handleAskQuestion}
    disabled={!document || !question.trim() || isLoading}
  ><Send className="w-4 h-4" /></Button></div></CardContent></Card></div></div></div></div>;
};
var stdin_default = QnAPage;
export {
  stdin_default as default
};
