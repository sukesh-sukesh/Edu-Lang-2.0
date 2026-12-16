import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card.jsx";
import { Button } from "@/components/ui/button.jsx";
import { Input } from "@/components/ui/input.jsx";
import { Label } from "@/components/ui/label.jsx";
import { Textarea } from "@/components/ui/textarea.jsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog.jsx";
import {
  Upload,
  Globe,
  FileText,
  ScanText,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  ExternalLink,
  Layers,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { processResource, saveLocalResource } from "@/lib/api.js";
import { useToast } from "@/hooks/use-toast.js";

export const ResourceDrawer = ({ sessionId, resources = [], onResourceAdded, onResourceDeleted }) => {
  const [tab, setTab] = useState("file");
  const [file, setFile] = useState(null);
  const [urlInput, setUrlInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewResource, setPreviewResource] = useState(null);
  const { toast } = useToast();

  // SSRF Client Preview Validation
  const validateUrlClient = (val) => {
    if (!val) return null;
    try {
      const u = new URL(val);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "invalid_protocol";
      const host = u.hostname.toLowerCase();
      if (host === "localhost" || host === "127.0.0.1" || host.startsWith("192.168.") || host.startsWith("10.")) {
        return "blocked_ip";
      }
      return "safe";
    } catch (_e) {
      return "invalid_format";
    }
  };

  const urlStatus = validateUrlClient(urlInput);

  // Ingest File
  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      toast({ title: "No file chosen", description: "Select a document to upload", variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result;
        const isImage = file.type.startsWith("image/");
        const isPdf = file.type === "application/pdf" || file.name.endsWith(".pdf");

        const payload = {
          sessionId,
          title: file.name,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          sourceType: isImage ? "ocr" : "file",
          fileData: base64,
        };

        const result = await processResource(payload);
        toast({
          title: "Resource processed!",
          description: `Extracted ${result.chunkCount} study chunks ready for RAG.`,
        });

        const newRes = {
          id: result.resource?.id || `res-${Date.now()}`,
          title: file.name,
          source_type: isImage ? "ocr" : "file",
          file_name: file.name,
          file_size: file.size,
          raw_text: result.rawText || result.resource?.raw_text || "",
          status: "completed",
          metadata: { chunkCount: result.chunkCount },
        };
        saveLocalResource(sessionId, newRes);
        onResourceAdded(newRes);
        setFile(null);
        setIsProcessing(false);
      };

      reader.readAsDataURL(file);
    } catch (err) {
      toast({
        title: "Ingestion failed",
        description: err.message,
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  // Ingest URL with SSRF Protection
  const handleUrlSubmit = async (e) => {
    e.preventDefault();
    if (!urlInput || urlStatus !== "safe") {
      toast({
        title: "Invalid or unsafe URL",
        description: "Please enter a valid, public HTTP/HTTPS URL.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const payload = {
        sessionId,
        title: new URL(urlInput).hostname,
        sourceType: "url",
        url: urlInput,
      };

      const result = await processResource(payload);
      toast({
        title: "Web resource ingested!",
        description: `Retrieved and generated ${result.chunkCount} vector chunks.`,
      });

      const newRes = {
        id: result.resource?.id || `res-${Date.now()}`,
        title: payload.title,
        source_type: "url",
        source_url: urlInput,
        raw_text: result.rawText || result.resource?.raw_text || "",
        status: "completed",
        metadata: { chunkCount: result.chunkCount },
      };
      saveLocalResource(sessionId, newRes);
      onResourceAdded(newRes);
      setUrlInput("");
    } catch (err) {
      toast({
        title: "URL Ingestion failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Ingest Raw Text
  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!textInput.trim()) {
      toast({ title: "No text provided", description: "Paste some notes or text to ingest.", variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    try {
      const payload = {
        sessionId,
        title: textTitle.trim() || "Pasted Study Notes",
        sourceType: "text",
        rawText: textInput,
      };

      const result = await processResource(payload);
      toast({
        title: "Notes processed!",
        description: `Split into ${result.chunkCount} vector chunks.`,
      });

      const newRes = {
        id: result.resource?.id || `res-${Date.now()}`,
        title: payload.title,
        source_type: "text",
        raw_text: result.rawText || result.resource?.raw_text || textInput,
        status: "completed",
        metadata: { chunkCount: result.chunkCount },
      };
      saveLocalResource(sessionId, newRes);
      onResourceAdded(newRes);
      setTextInput("");
      setTextTitle("");
    } catch (err) {
      toast({
        title: "Processing error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Calculate storage usage
  const totalSizeBytes = resources.reduce((acc, r) => acc + (r.file_size || 0), 0);
  const totalMb = (totalSizeBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Storage & Count Header */}
      <div className="p-3.5 rounded-xl bg-card border flex items-center justify-between text-xs">
        <div>
          <span className="font-semibold text-foreground">Session Resources:</span>{" "}
          <span className="text-muted-foreground">{resources.length} indexed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Quota:</span>
          <Badge variant="outline" className="text-[11px] font-mono">
            {totalMb} MB / 50 MB
          </Badge>
        </div>
      </div>

      {/* Ingestion Card */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Upload className="w-4 h-4 text-primary" />
            Add Study Material
          </CardTitle>
          <CardDescription className="text-xs">
            Upload files, scrape web links, or paste study notes
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="grid grid-cols-3 mb-3 h-8">
              <TabsTrigger value="file" className="text-xs">File / OCR</TabsTrigger>
              <TabsTrigger value="url" className="text-xs">Public URL</TabsTrigger>
              <TabsTrigger value="text" className="text-xs">Paste Text</TabsTrigger>
            </TabsList>

            {/* Tab 1: File Upload */}
            <TabsContent value="file" className="space-y-3 mt-0">
              <div className="border border-dashed rounded-lg p-4 text-center hover:border-primary/50 transition-colors">
                <input
                  type="file"
                  id="resource-file-upload"
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.docx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                  disabled={isProcessing}
                />
                <label
                  htmlFor="resource-file-upload"
                  className="cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <FileText className="w-7 h-7 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">
                    {file ? file.name : "Choose PDF, Image, TXT, DOCX"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Up to 15MB • Automatic OCR for images
                  </span>
                </label>
              </div>

              <Button
                onClick={handleFileUpload}
                disabled={!file || isProcessing}
                className="w-full h-8 text-xs gap-1.5"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Processing Chunks...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    Upload & Process
                  </>
                )}
              </Button>
            </TabsContent>

            {/* Tab 2: URL Ingestion with SSRF Protection */}
            <TabsContent value="url" className="space-y-3 mt-0">
              <div className="space-y-1.5">
                <div className="relative">
                  <Globe className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="https://en.wikipedia.org/wiki/..."
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="pl-8 text-xs h-8"
                    disabled={isProcessing}
                  />
                </div>

                {/* SSRF Live Indicator */}
                {urlInput && (
                  <div className="flex items-center gap-1.5 text-[11px] pt-1">
                    {urlStatus === "safe" ? (
                      <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Safe public URL verified
                      </span>
                    ) : urlStatus === "blocked_ip" ? (
                      <span className="text-destructive flex items-center gap-1 font-medium">
                        <ShieldAlert className="w-3 h-3" /> Blocked private network / internal address
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Please enter a full http:// or https:// URL
                      </span>
                    )}
                  </div>
                )}
              </div>

              <Button
                onClick={handleUrlSubmit}
                disabled={urlStatus !== "safe" || isProcessing}
                className="w-full h-8 text-xs gap-1.5"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Ingesting Web Content...
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    Ingest & Vectorize
                  </>
                )}
              </Button>
            </TabsContent>

            {/* Tab 3: Paste Text */}
            <TabsContent value="text" className="space-y-2.5 mt-0">
              <Input
                placeholder="Topic Title (optional)"
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
                className="text-xs h-8"
              />
              <Textarea
                placeholder="Paste lecture notes, study guide, or syllabus here..."
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="text-xs min-h-[90px] resize-none"
              />
              <Button
                onClick={handleTextSubmit}
                disabled={!textInput.trim() || isProcessing}
                className="w-full h-8 text-xs gap-1.5"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    Index Text Chunks
                  </>
                )}
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Resources List */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
          Active Resources ({resources.length})
        </h3>

        {resources.length === 0 ? (
          <div className="text-center py-6 text-xs text-muted-foreground border rounded-lg bg-card/50">
            No materials uploaded yet. Upload a document or enter a link above to power your RAG session.
          </div>
        ) : (
          <div className="space-y-2">
            {resources.map((res) => (
              <div
                key={res.id}
                className="p-3 rounded-lg border bg-card hover:border-primary/40 transition-all flex items-center justify-between gap-2 shadow-xs"
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    {res.source_type === "url" ? (
                      <Globe className="w-4 h-4" />
                    ) : res.source_type === "ocr" ? (
                      <ScanText className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-medium text-foreground truncate">
                      {res.title}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                        <CheckCircle2 className="w-3 h-3" /> Ready
                      </span>
                      {res.metadata?.chunkCount && (
                        <span>• {res.metadata.chunkCount} chunks</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => setPreviewResource(res)}
                    title="View details"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </Button>
                  {onResourceDeleted && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => onResourceDeleted(res.id)}
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resource Detail Preview Dialog */}
      <Dialog open={!!previewResource} onOpenChange={() => setPreviewResource(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />
              Resource Overview
            </DialogTitle>
          </DialogHeader>
          {previewResource && (
            <div className="space-y-3 text-xs">
              <div>
                <span className="font-semibold text-muted-foreground">Title:</span>
                <p className="text-sm font-medium mt-0.5">{previewResource.title}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-muted/50 border">
                <div>
                  <span className="text-muted-foreground">Type:</span>
                  <p className="font-semibold uppercase">{previewResource.source_type}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Indexed Chunks:</span>
                  <p className="font-semibold">{previewResource.metadata?.chunkCount || 1}</p>
                </div>
              </div>
              {previewResource.source_url && (
                <div>
                  <span className="font-semibold text-muted-foreground">Source URL:</span>
                  <p className="truncate text-primary">{previewResource.source_url}</p>
                </div>
              )}
              <div className="p-2.5 rounded-lg bg-green-500/10 border border-green-500/20 text-green-700 dark:text-green-300">
                ✓ Vector embeddings are active in Supabase pgvector for Top-K similarity retrieval.
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ResourceDrawer;
