"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
    ArrowLeft,
    PaperPlaneRight,
    FileText,
    Image as ImageIcon,
    Video,
    UploadSimple,
    X,
    CircleNotch,
    Sparkle,
    Robot,
    User,
    Brain,
    Cpu,
    WarningCircle,
    Trash,
    Eye,
    Plus,
    ClockCounterClockwise,
    ListPlus,
    ChartBar,
    ChatsCircle,
    Lightning,
} from "@phosphor-icons/react";
import MagicCard from "@/components/ui/magic-card";
import Particles from "@/components/ui/particles";
import BlurFade from "@/components/ui/blur-fade";
import UserMenu from "@/components/user-menu";
import PDFViewer from "@/components/pdf-viewer";
import {
    initEngine,
    generateResponse,
    isEngineReady,
    checkWebGPUSupport,
    getEngine,
    type InitProgress,
} from "@/lib/webllm-engine";
import { extractText, type TextChunk } from "@/lib/pdf-parser";
import {
    buildDocumentVectors,
    semanticSearch,
    multiDocumentSearch,
    autoSummarizeDocument,
    getSuggestions,
    clearDocumentVectors,
    removeDocumentVector,
    executeAgentTask,
    type AgentAction,
} from "@/lib/pdf-intelligence";
import {
    saveDocument,
    getUserDocuments,
    getSessionDocuments,
    deleteDocument,
    clearUserDocuments,
    saveMessage,
    getUserMessages,
    getSessionMessages,
    clearUserMessages,
    createSession,
    getUserSessions,
    deleteSession,
    updateLastSession,
    getUserSettings,
    type SavedDocument,
    type SavedMessage,
    type ChatSession,
} from "@/lib/storage";

interface Message {
    id: string;
    role: "user" | "assistant";
    content: string;
    sources?: { text: string; page: number; score: number }[];
    timestamp: Date;
    isStreaming?: boolean;
}

interface UploadedFile {
    id: string;
    name: string;
    type: "pdf" | "image" | "video";
    size: number;
    chunks?: number;
    content?: string[];
    status: "uploading" | "processing" | "ready" | "error";
    file?: File; // Original file for viewing
}

type EngineStatus = "idle" | "checking" | "loading" | "ready" | "error";

export default function ChatPage() {
    const { data: session } = useSession();
    const userId = session?.user?.id || "anonymous";

    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [processingStatus, setProcessingStatus] = useState("");
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [isMounted, setIsMounted] = useState(false);

    // WebLLM state
    const [engineStatus, setEngineStatus] = useState<EngineStatus>("idle");
    const [engineProgress, setEngineProgress] = useState<InitProgress | null>(null);
    const [webGPUSupported, setWebGPUSupported] = useState<boolean | null>(null);
    const [streamingContent, setStreamingContent] = useState("");

    // PDF Viewer state
    const [viewingFile, setViewingFile] = useState<File | null>(null);
    const originalFiles = useRef<Map<string, File>>(new Map());

    // Reliable content storage (bypasses React state closure issues)
    const fileContentsRef = useRef<Map<string, string[]>>(new Map());

    // Smart PDF Intelligence state
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [isSummarizing, setIsSummarizing] = useState(false);
    const docChunks = useRef<Map<string, TextChunk[]>>(new Map());

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Check WebGPU support on mount and reset engine status
    useEffect(() => {
        setIsMounted(true);
        checkWebGPUSupport().then(setWebGPUSupported);

        // Reset engine status on mount - we need to check actual state
        // The engine variable is in a different module scope, so we need to check it
        if (!isEngineReady()) {
            console.log("Engine not ready on mount, resetting status");
            setEngineStatus("idle");
        } else {
            console.log("Engine ready on mount");
            setEngineStatus("ready");
        }
    }, []);

    const loadSessions = useCallback(async (): Promise<ChatSession[]> => {
        if (!userId) return [];
        try {
            const userSessions = await getUserSessions(userId);
            setSessions(userSessions);
            return userSessions;
        } catch (error) {
            console.error("Error loading sessions:", error);
            return [];
        }
    }, [userId]);

    // Load saved data when user logs in
    useEffect(() => {
        async function initSessions() {
            if (!userId) {
                console.log("No userId yet, skipping initSessions");
                return;
            }

            console.log("initSessions triggered for userId:", userId);
            setIsLoadingData(true);
            try {
                // 1. Load user settings to find lastSessionId
                const settings = await getUserSettings(userId);
                console.log("Loaded settings:", settings);

                // 2. Load all sessions
                const userSessions = await loadSessions() || [];
                console.log("Loaded sessions on init:", userSessions);

                let targetSessionId = settings?.lastSessionId;

                // 3. If no sessions exist, or target session is missing, create a new one
                if (!userSessions || userSessions.length === 0) {
                    console.log("No sessions found, creating first session...");
                    const newSession = await createSession(userId);
                    console.log("Created new session:", newSession);
                    setSessions([newSession]);
                    targetSessionId = newSession.id;
                } else if (!targetSessionId || !userSessions.find(s => s.id === targetSessionId)) {
                    targetSessionId = userSessions[0].id;
                    console.log("Target session missing, defaulting to:", targetSessionId);
                }

                console.log("Setting currentSessionId to:", targetSessionId);
                setCurrentSessionId(targetSessionId!);

                if (targetSessionId && targetSessionId !== settings?.lastSessionId) {
                    await updateLastSession(userId, targetSessionId);
                }
            } catch (error) {
                console.error("Error initializing sessions:", error);
            } finally {
                setIsLoadingData(false);
            }
        }

        if (isMounted) {
            initSessions();
        }
    }, [userId, isMounted, loadSessions]);

    // Load messages and documents for the current session
    useEffect(() => {
        async function loadSessionData() {
            if (!currentSessionId) return;

            setIsLoadingData(true);
            try {
                // Clear previous session's semantic vectors
                clearDocumentVectors();
                docChunks.current.clear();

                // Load documents for this session
                const savedDocs = await getSessionDocuments(currentSessionId);
                const loadedFiles: UploadedFile[] = savedDocs.map((doc) => ({
                    id: doc.id,
                    name: doc.name,
                    type: doc.type,
                    size: doc.size,
                    chunks: doc.content.length,
                    content: doc.content,
                    status: "ready" as const,
                }));
                setFiles(loadedFiles);

                // IMPORTANT: Populate fileContentsRef for reliable AI access
                fileContentsRef.current.clear();
                savedDocs.forEach((doc) => {
                    if (doc.content && doc.content.length > 0) {
                        fileContentsRef.current.set(doc.id, doc.content);
                        console.log(`Loaded ${doc.content.length} chunks for ${doc.name} into ref`);

                        // Create TextChunk objects for semantic search
                        const chunks: TextChunk[] = doc.content.map((text, index) => ({
                            text,
                            page: 1, // Default page, could be enhanced
                            index,
                        }));
                        docChunks.current.set(doc.id, chunks);

                        // Build semantic vectors for this document
                        buildDocumentVectors(doc.id, chunks);
                    }
                });
                console.log(`Total files in contentRef after load: ${fileContentsRef.current.size}`);

                // Generate intelligent suggestions based on document content
                if (docChunks.current.size > 0) {
                    const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
                    const newSuggestions = getSuggestions(allChunks);
                    setSuggestions(newSuggestions);
                }

                // Load messages for this session
                const savedMessages = await getSessionMessages(currentSessionId);
                const loadedMessages: Message[] = savedMessages.map((msg) => ({
                    id: msg.id,
                    role: msg.role,
                    content: msg.content,
                    sources: msg.sources,
                    timestamp: msg.createdAt,
                }));
                setMessages(loadedMessages);

                console.log(`Loaded session ${currentSessionId}: ${loadedFiles.length} docs, ${loadedMessages.length} msgs`);
            } catch (error) {
                console.error("Error loading session data:", error);
            } finally {
                setIsLoadingData(false);
            }
        }

        if (isMounted) {
            loadSessionData();
        }
    }, [currentSessionId, isMounted]);

    const handleCreateSession = async () => {
        if (!userId) return;
        console.log("handleCreateSession triggered for user:", userId);
        setIsLoadingData(true);
        try {
            const newSession = await createSession(userId);
            console.log("Created new session:", newSession);
            setSessions(prev => [newSession, ...prev]);
            setCurrentSessionId(newSession.id);
            await updateLastSession(userId, newSession.id);
        } catch (error) {
            console.error("Error creating session:", error);
        } finally {
            setIsLoadingData(false);
        }
    };

    const switchSession = async (sessionId: string) => {
        if (sessionId === currentSessionId) return;
        setCurrentSessionId(sessionId);
        await updateLastSession(userId, sessionId);
    };

    const handleDeleteSession = async (sessionId: string) => {
        if (!confirm("TERMINATE THIS SESSION? ALL DATA WILL BE WIPED.")) return;

        try {
            await deleteSession(sessionId);
            const remaining = sessions.filter(s => s.id !== sessionId);
            setSessions(remaining);

            if (currentSessionId === sessionId) {
                if (remaining.length > 0) {
                    setCurrentSessionId(remaining[0].id);
                    await updateLastSession(userId, remaining[0].id);
                } else {
                    handleCreateSession();
                }
            }
        } catch (error) {
            console.error("Error deleting session:", error);
        }
    };

    // Scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, streamingContent]);

    // Initialize the AI engine
    const initializeEngine = useCallback(async () => {
        // Check actual engine state, not just status
        if (isEngineReady()) {
            console.log("Engine already ready, skipping initialization");
            return;
        }

        if (engineStatus === "loading") {
            console.log("Engine already loading, skipping initialization");
            return;
        }

        console.log("Initializing engine...");
        setEngineStatus("loading");
        setEngineProgress({ progress: 0, text: "Starting AI engine..." });

        try {
            await initEngine((progress) => {
                setEngineProgress(progress);
            });
            console.log("Engine initialization complete");
            setEngineStatus("ready");
            setEngineProgress(null);
        } catch (error) {
            console.error("Failed to initialize engine:", error);
            setEngineStatus("error");
            setEngineProgress(null);
        }
    }, [engineStatus]);

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => setIsDragging(false);

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFiles = Array.from(e.dataTransfer.files);
        await processFiles(droppedFiles);
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            await processFiles(Array.from(e.target.files));
        }
    };

    const getFileType = (file: File): "pdf" | "image" | "video" => {
        if (file.type === "application/pdf") return "pdf";
        if (file.type.startsWith("image/")) return "image";
        if (file.type.startsWith("video/")) return "video";
        return "pdf";
    };

    const processFiles = async (fileList: File[]) => {
        if (!currentSessionId) {
            console.warn("No active session, files may not persist correctly");
        }

        for (const file of fileList) {
            const id = `file_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const uploadedFile: UploadedFile = {
                id,
                name: file.name,
                type: getFileType(file),
                size: file.size,
                status: "uploading",
            };

            setFiles((prev) => [...prev, uploadedFile]);
            console.log("Added file to state:", file.name);

            try {
                // Use real PDF parser to extract text
                console.log("Starting PDF processing for:", file.name);
                setFiles((prev) =>
                    prev.map((f) => (f.id === id ? { ...f, status: "processing" } : f))
                );

                console.log("Calling extractText...");
                const chunks = await extractText(file, (msg) => {
                    console.log("Extract progress:", msg);
                    setProcessingStatus(msg);
                });
                console.log("Extracted chunks:", chunks.length);

                // Store the actual extracted content
                const contentTexts = chunks.map((c) => c.text);

                // Get binary data for storage
                console.log("Getting array buffer...");
                const arrayBuffer = await file.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                console.log("Array buffer size:", uint8Array.length);

                // Save to IndexedDB for persistence
                console.log("Saving to IndexedDB with sessionId:", currentSessionId || "legacy");
                const savedId = await saveDocument({
                    userId,
                    sessionId: currentSessionId || "legacy",
                    name: file.name,
                    type: getFileType(file),
                    size: file.size,
                    content: contentTexts,
                    data: uint8Array,
                });
                console.log("Saved with ID:", savedId);
                console.log("ContentTexts length:", contentTexts.length);
                console.log("First content preview:", contentTexts[0]?.substring(0, 100));

                // Store content in ref for reliable access (bypasses state closure issues)
                fileContentsRef.current.set(savedId, contentTexts);
                console.log("Stored content in fileContentsRef, total files:", fileContentsRef.current.size);

                // NEW: Build semantic vectors for intelligent search
                console.log("Building semantic vectors for", file.name);
                console.log("Chunks to store:", chunks.length);
                buildDocumentVectors(savedId, chunks);
                docChunks.current.set(savedId, chunks);
                console.log("docChunks.current.size after storing:", docChunks.current.size);
                console.log("Stored chunks for savedId:", savedId, "count:", docChunks.current.get(savedId)?.length);

                // Update file state with content
                setFiles((prev) => {
                    const updated = prev.map((f) =>
                        f.id === id
                            ? { ...f, id: savedId, status: "ready" as const, chunks: chunks.length, content: contentTexts }
                            : f
                    );
                    return updated;
                });
                console.log("File status set to ready");

                // Store original file for PDF viewer
                originalFiles.current.set(savedId, file);

                setProcessingStatus("");

                console.log(`✓ Saved ${chunks.length} chunks from ${file.name}`);

                // NEW: Generate intelligent suggestions based on document content
                const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
                console.log("Total chunks in docChunks for suggestions:", allChunks.length);
                const newSuggestions = getSuggestions(allChunks);
                setSuggestions(newSuggestions);
            } catch (error) {
                console.error(`Error processing ${file.name}:`, error);
                console.error("Error stack:", (error as Error).stack);
                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === id ? { ...f, status: "error" } : f
                    )
                );
                setProcessingStatus(`Error processing ${file.name}`);
            }
        }

        // Auto-initialize engine when first file is uploaded
        if (!isEngineReady() && engineStatus === "idle") {
            initializeEngine();
        }
    };

    const handleViewSource = (doc: any) => {
        console.log("=== HANDLE VIEW SOURCE ===");
        console.log("Doc ID:", doc.id);
        console.log("Doc name:", doc.name);
        console.log("Has data in memory:", originalFiles.current.has(doc.id));
        console.log("Has data in doc object:", !!doc.data);
        console.log("Doc object keys:", Object.keys(doc));

        // If we already have the File object in memory, use it
        if (originalFiles.current.has(doc.id)) {
            const file = originalFiles.current.get(doc.id)!;
            console.log("Using file from memory:", file.name, "Size:", file.size);
            setViewingFile(file);
            return;
        }

        // If it's a saved doc with data, convert it back to a File
        if (doc.data) {
            console.log("Reconstructing file from stored data, bytes:", doc.data.length);
            const blob = new Blob([doc.data], { type: "application/pdf" });
            const file = new File([blob], doc.name, { type: "application/pdf" });
            console.log("Reconstructed file:", file.name, "Size:", file.size);
            setViewingFile(file);
            return;
        }

        console.error("No file data available for:", doc.name);
        alert("DOCUMENT_DATA_NOT_FOUND_IN_BUFFER\n\nThe PDF data is not available. Please re-upload the file.");
    };

    const removeFile = async (id: string) => {
        await deleteDocument(id);
        setFiles((prev) => prev.filter((f) => f.id !== id));
        // Clean up semantic vectors
        removeDocumentVector(id);
        docChunks.current.delete(id);
        fileContentsRef.current.delete(id);

        // Update suggestions
        if (docChunks.current.size > 0) {
            const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
            const newSuggestions = getSuggestions(allChunks);
            setSuggestions(newSuggestions);
        } else {
            setSuggestions([]);
        }
    };

    // NEW: Quick Action Handlers for smart PDF analysis
    const handleQuickAction = async (action: AgentAction) => {
        console.log("=== QUICK ACTION START ===");
        console.log("Action:", action);
        console.log("currentSessionId:", currentSessionId);
        console.log("docChunks.current.size:", docChunks.current.size);

        if (!currentSessionId || docChunks.current.size === 0) {
            console.error("Cannot execute action - no session or no document chunks");
            if (docChunks.current.size === 0) {
                alert("No document content available. Please upload a PDF first and make sure it has text content.");
            }
            return;
        }

        const userMessage: Message = {
            id: `msg_${Date.now()}`,
            role: "user",
            content: getActionLabel(action),
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        setIsLoading(true);

        // Add placeholder for assistant message
        const assistantId = `msg_${Date.now()}_assistant`;
        setMessages((prev) => [
            ...prev,
            {
                id: assistantId,
                role: "assistant",
                content: "",
                timestamp: new Date(),
                isStreaming: true,
            },
        ]);

        try {
            // Make sure engine is ready
            if (!isEngineReady()) {
                console.log("Engine not ready, initializing...");
                await initializeEngine();
            }

            // Get context from all documents
            const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
            console.log("Total chunks for analysis:", allChunks.length);

            // Use ALL available chunks for better context (not just first 50)
            const contextChunks = allChunks.map((c: TextChunk) => c.text);
            console.log("Context chunks for AI:", contextChunks.length);
            console.log("First context chunk preview:", contextChunks[0]?.substring(0, 200));

            if (contextChunks.length === 0) {
                console.error("No context chunks available!");
                throw new Error("No document content available for analysis");
            }

            // Use the smart agent for this action
            const engine = getEngine();
            if (!engine) throw new Error("Engine not ready");

            let fullResponse = "";
            await executeAgentTask(
                {
                    action,
                    context: contextChunks,
                    onProgress: (msg) => console.log("Agent progress:", msg),
                    onToken: (token) => {
                        fullResponse += token;
                        setStreamingContent(fullResponse);

                        // Update the message in real-time
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === assistantId
                                    ? { ...m, content: fullResponse }
                                    : m
                            )
                        );
                    },
                },
                engine
            );

            // Finalize message
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? {
                            ...m,
                            content: fullResponse,
                            isStreaming: false,
                        }
                        : m
                )
            );

            // Save to IndexedDB
            await saveMessage({
                id: assistantId,
                userId,
                sessionId: currentSessionId,
                role: "assistant",
                content: fullResponse,
            });
            await saveMessage({
                id: userMessage.id,
                userId,
                sessionId: currentSessionId,
                role: "user",
                content: userMessage.content,
            });

            console.log("=== QUICK ACTION COMPLETE ===");
        } catch (error) {
            console.error("Error executing quick action:", error);
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? {
                            ...m,
                            content: "I encountered an error. Please try again.",
                            isStreaming: false,
                        }
                        : m
                )
            );
        } finally {
            setIsLoading(false);
            setStreamingContent("");
        }
    };

    const getActionLabel = (action: AgentAction): string => {
        const labels: Record<AgentAction, string> = {
            summarize: "Please provide a comprehensive summary of this document.",
            analyze: "Please provide a deep analysis of this document.",
            extract_key_points: "Please extract all key points from this document.",
            extract_topics: "Please identify and categorize the main topics in this document.",
            answer_questions: "I have a question about this document.",
            compare: "Please compare the content in these documents.",
        };
        return labels[action];
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage: Message = {
            id: `msg_${Date.now()}`,
            role: "user",
            content: input,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);

        // Save user message to IndexedDB
        if (currentSessionId) {
            await saveMessage({
                id: userMessage.id,
                userId,
                sessionId: currentSessionId,
                role: "user",
                content: userMessage.content,
            });
            // Refresh sessions to update title if it's the first message
            if (messages.length === 0) {
                await loadSessions();
            }
        }

        const currentInput = input;
        setInput("");
        setIsLoading(true);
        setStreamingContent("");

        // Add placeholder for assistant message
        const assistantId = `msg_${Date.now()}_assistant`;
        setMessages((prev) => [
            ...prev,
            {
                id: assistantId,
                role: "assistant",
                content: "",
                timestamp: new Date(),
                isStreaming: true,
            },
        ]);

        try {
            // Make sure engine is ready
            if (!isEngineReady()) {
                await initializeEngine();
            }

            // NEW: Smart Semantic Search - Find relevant chunks using TF-IDF
            let context: string[] = [];

            // For summarization/analysis, use ALL chunks. For questions, use semantic search.
            const isSummaryQuery = /^(summarize|analyse|analyze|key points|topics|what is|describe)/i.test(currentInput);
            const contextLimit = isSummaryQuery ? 100 : 10; // More context for summaries

            if (docChunks.current.size > 0) {
                if (isSummaryQuery) {
                    // For summaries, use all chunks in order
                    const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
                    context = allChunks.map(c => `[Page ${c.page}] ${c.text}`);
                    console.log("Using ALL chunks for summary:", context.length);
                } else {
                    // Use semantic search for specific questions
                    console.log("Using semantic search for:", currentInput);
                    const results = multiDocumentSearch(currentInput, docChunks.current, contextLimit);
                    console.log("Semantic search found:", results.length, "relevant chunks");

                    context = results.map(r => `[Page ${r.chunk.page}] ${r.chunk.text}`);
                }

                // Store sources for display (top 5)
                const sourceCount = Math.min(context.length, 5);
                const finalSources = context.slice(0, sourceCount).map((text, i) => {
                    const match = text.match(/\[Page (\d+)\] (.+)/);
                    return {
                        text: text.slice(0, 100) + "...",
                        page: match ? parseInt(match[1]) : i + 1,
                        score: 1 - (i * 0.1), // Simple decreasing score
                    };
                });

                console.log("Context chunks selected:", context.length);
            } else {
                // Fallback to simple keyword matching if no semantic vectors
                const getRelevantChunks = (query: string, allChunks: string[], limit = 5) => {
                    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
                    if (keywords.length === 0) return allChunks.slice(0, limit);

                    const scored = allChunks.map(chunk => {
                        let score = 0;
                        const chunkLower = chunk.toLowerCase();
                        keywords.forEach(word => {
                            if (chunkLower.includes(word)) score += 1;
                        });
                        return { chunk, score };
                    });

                    return scored
                        .sort((a, b) => b.score - a.score)
                        .filter(item => item.score > 0 || allChunks.indexOf(item.chunk) < limit)
                        .slice(0, limit)
                        .map(item => item.chunk);
                };

                // Gather context from uploaded files - use fileContentsRef for reliable content access
                console.log("Files in state:", files.length, "Files in contentRef:", fileContentsRef.current.size);

                // Get all content - try ref first, fall back to state
                let allChunks: string[] = [];

                // First try the ref (most reliable for newly uploaded files)
                fileContentsRef.current.forEach((chunks, fileId) => {
                    console.log(`Ref: File ${fileId}: ${chunks.length} chunks`);
                    allChunks.push(...chunks);
                });

                // Fallback: If ref is empty, use files state (for loaded session data)
                if (allChunks.length === 0 && files.length > 0) {
                    console.log("Ref empty, falling back to files state...");
                    files.forEach(f => {
                        if (f.status === "ready" && f.content && f.content.length > 0) {
                            console.log(`State: File ${f.name}: ${f.content.length} chunks`);
                            allChunks.push(...f.content);
                        }
                    });
                }

                console.log("Total chunks gathered:", allChunks.length);
                context = getRelevantChunks(currentInput, allChunks);
            }

            console.log("Context chunks selected:", context.length);

            // Generate response with streaming
            let fullResponse = "";
            await generateResponse(currentInput, context, (token) => {
                fullResponse += token;
                setStreamingContent(fullResponse);

                // Update the message in real-time
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === assistantId
                            ? { ...m, content: fullResponse }
                            : m
                    )
                );
            });

            // Finalize message
            const finalSources = context.length > 0
                ? context.slice(0, 3).map((text, i) => ({
                    text: text.slice(0, 100) + "...",
                    page: i + 1,
                    score: 0.95 - i * 0.05,
                }))
                : undefined;

            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? {
                            ...m,
                            content: fullResponse,
                            isStreaming: false,
                            sources: finalSources,
                        }
                        : m
                )
            );

            // Save assistant message to IndexedDB
            if (currentSessionId) {
                await saveMessage({
                    id: assistantId,
                    userId,
                    sessionId: currentSessionId,
                    role: "assistant",
                    content: fullResponse,
                    sources: finalSources,
                });
            }
        } catch (error) {
            console.error("Error generating response:", error);
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? {
                            ...m,
                            content: "I encountered an error generating a response. Please try again.",
                            isStreaming: false,
                        }
                        : m
                )
            );
        } finally {
            setIsLoading(false);
            setStreamingContent("");
        }
    };

    const FileIcon = ({ type }: { type: string }) => {
        switch (type) {
            case "pdf":
                return <FileText className="w-4 h-4 text-red-400" />;
            case "image":
                return <ImageIcon className="w-4 h-4 text-green-400" />;
            case "video":
                return <Video className="w-4 h-4 text-blue-400" />;
            default:
                return <FileText className="w-4 h-4" />;
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground selection:bg-accent selection:text-accent-foreground flex flex-col md:flex-row overflow-hidden font-mono">
            {/* Blueprint Grid Background */}
            <div className="fixed inset-0 blueprint-grid opacity-20 pointer-events-none z-0" />

            {/* Sidebar - Technical Shell */}
            <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-border bg-card/80 backdrop-blur-md flex flex-col z-20 transition-all duration-500 ease-in-out">
                {/* Status Bar */}
                <div className="hazard-stripe h-1 w-full" />

                {/* Header Section */}
                <div className="p-6 space-y-6">
                    <div className="flex items-center justify-between">
                        <Link href="/" className="group flex items-center gap-2 text-xs font-bold tracking-tighter hover:text-accent transition-colors">
                            <span className="opacity-50 group-hover:opacity-100">[</span>
                            <ArrowLeft className="w-3 h-3" />
                            <span>EXIT_CONSOE</span>
                            <span className="opacity-50 group-hover:opacity-100">]</span>
                        </Link>
                        <UserMenu />
                    </div>

                    <div className="space-y-1">
                        <h1 className="text-3xl display-text leading-none tracking-tighter">AEGIS_OS</h1>
                        <p className="text-[10px] opacity-40 uppercase tracking-[0.2em]">Local Intelligence v1.0.4</p>
                    </div>

                    <button
                        onClick={handleCreateSession}
                        className="w-full technical-border bg-accent text-accent-foreground hover:bg-zinc-800 hover:text-white py-3 px-4 text-[10px] font-bold uppercase transition-all flex items-center justify-center gap-2 group"
                    >
                        <Plus className="w-3 h-3 group-hover:rotate-90 transition-transform duration-300" />
                        INIT_NEW_CHAT
                    </button>
                </div>

                {/* Session History - NEW */}
                <div className="flex-1 overflow-hidden flex flex-col border-t border-border">
                    <div className="px-6 py-4 flex items-center gap-2 bg-black/20">
                        <ClockCounterClockwise className="w-3 h-3 text-accent" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">Session_History</span>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar px-3 space-y-1 py-2">
                        {isMounted && sessions.map((s) => (
                            <div
                                key={s.id}
                                className={`group flex items-center gap-2 px-3 py-2 text-[10px] uppercase font-bold cursor-pointer transition-all border ${currentSessionId === s.id
                                    ? "bg-accent/10 border-accent text-accent"
                                    : "border-transparent hover:bg-zinc-900 text-zinc-500 hover:text-zinc-200"
                                    }`}
                                onClick={() => switchSession(s.id)}
                            >
                                <div className="flex-1 truncate">
                                    {s.title}
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteSession(s.id);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 transition-all"
                                >
                                    <Trash className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Engine Controller */}
                <div className="px-6 py-4 border-y border-border bg-black/20">
                    <div className="flex items-center gap-2 mb-3">
                        <Cpu className="w-3 h-3 text-accent" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">Engine_Status</span>
                    </div>

                    {engineStatus === "idle" && (
                        <button
                            onClick={initializeEngine}
                            className="w-full border border-accent/30 text-accent text-[10px] py-3 px-4 hover:bg-accent hover:text-accent-foreground transition-all uppercase font-bold"
                        >
                            BOOT_AI_ENGINE (512MB)
                        </button>
                    )}

                    {engineStatus === "loading" && engineProgress && (
                        <div className="space-y-2">
                            <div className="flex justify-between text-[8px] uppercase font-bold">
                                <span className="text-accent">{engineProgress.text}</span>
                                <span>{engineProgress.progress}%</span>
                            </div>
                            <div className="h-0.5 bg-border overflow-hidden">
                                <motion.div
                                    className="h-full bg-accent"
                                    initial={{ width: "0%" }}
                                    animate={{ width: `${engineProgress.progress}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {engineStatus === "ready" && (
                        <div className="flex items-center gap-2 py-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                            <span className="text-[10px] font-bold text-green-500 uppercase">SYS_READY</span>
                        </div>
                    )}
                </div>

                {/* Session Assets */}
                <div className="flex-1 overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FileText className="w-3 h-3 opacity-50" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Session_Files</span>
                        </div>
                        <span className="text-[8px] opacity-30">{files.length} ITEMS</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                        <AnimatePresence>
                            {files.map((file) => (
                                <motion.div
                                    key={file.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    className="group relative p-3 border border-border hover:border-accent/50 bg-black/10 transition-all flex items-center gap-3"
                                >
                                    <div className="p-2 border border-border group-hover:border-accent/30 transition-colors">
                                        <FileIcon type={file.type} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-medium truncate uppercase tracking-tight">{file.name}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-[8px] opacity-30">{(file.size / 1024 / 1024).toFixed(1)}MB</span>
                                            {file.status === "ready" && <span className="text-[8px] text-green-500 font-bold tracking-tighter">[VAL_OK]</span>}
                                        </div>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {file.type === "pdf" && file.status === "ready" && (
                                            <button
                                                onClick={() => handleViewSource(file)}
                                                className="p-1.5 hover:text-accent transition-colors"
                                                title="View Source"
                                            >
                                                <Eye className="w-3 h-3" />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => removeFile(file.id)}
                                            className="p-1.5 hover:text-red-500 transition-colors"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>

                        {files.length === 0 && !isLoadingData && (
                            <div className="h-32 border border-dashed border-zinc-800 flex flex-col items-center justify-center space-y-2 opacity-20">
                                <UploadSimple className="w-4 h-4" />
                                <span className="text-[10px] uppercase font-bold">AWAIT_INPUT</span>
                            </div>
                        )}
                    </div>
                </div>
            </aside>

            {/* Main Console Area */}
            <main className="flex-1 relative flex flex-col z-10 min-w-0">
                {/* Console Header */}
                <div className="h-14 border-b border-border bg-card/30 backdrop-blur-sm flex items-center justify-between px-6">
                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-2">
                            <div className="w-1 h-1 bg-accent" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-accent">Terminal_Live</span>
                        </div>
                        <div className="hidden md:flex items-center gap-4 text-[9px] font-medium opacity-30">
                            <span>LATENCY: 0.12ms</span>
                            <span>BUFF: 4096TK</span>
                            <span>SEC: AES-LOCAL</span>
                        </div>
                    </div>
                    {webGPUSupported === false && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/30 text-red-500">
                            <WarningCircle className="w-3 h-3" />
                            <span className="text-[9px] font-bold uppercase">WebGPU_Not_Found</span>
                        </div>
                    )}
                </div>

                {/* Message Log */}
                <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8 custom-scrollbar">
                    {messages.length === 0 ? (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-2xl mx-auto"
                        >
                            <div className="w-16 h-16 border border-border flex items-center justify-center">
                                <Sparkle className="w-8 h-8 text-accent animate-pulse-glow" />
                            </div>
                            <div className="space-y-3">
                                <h2 className="text-4xl display-text tracking-tighter leading-none">AEGIS_SESSION_START</h2>
                                <p className="text-xs leading-relaxed opacity-40 font-medium">
                                    YOU ARE RUNNING A FULLY ISOLATED INTELLIGENCE INSTANCE ON LOCAL HARDWARE.
                                    NO DATA PACKETS ARE BROADCAST TO THE EXTERNAL WEB.
                                    UPLOAD ASSETS IN THE SIDEBAR TO BEGIN CROSS-DOCUMENT REASONING.
                                </p>
                            </div>

                            {/* NEW: Quick Action Buttons */}
                            {files.length > 0 && (
                                <div className="w-full space-y-3 pt-4">
                                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-50">Quick Actions</div>
                                    <div className="flex flex-wrap justify-center gap-2">
                                        <button
                                            onClick={() => handleQuickAction("summarize")}
                                            disabled={isLoading}
                                            className="flex items-center gap-2 px-4 py-2 text-[10px] font-bold uppercase border border-accent/30 hover:border-accent hover:bg-accent/10 transition-all disabled:opacity-50"
                                        >
                                            <FileText className="w-3 h-3" />
                                            Summarize
                                        </button>
                                        <button
                                            onClick={() => handleQuickAction("analyze")}
                                            disabled={isLoading}
                                            className="flex items-center gap-2 px-4 py-2 text-[10px] font-bold uppercase border border-accent/30 hover:border-accent hover:bg-accent/10 transition-all disabled:opacity-50"
                                        >
                                            <ChartBar className="w-3 h-3" />
                                            Analyze
                                        </button>
                                        <button
                                            onClick={() => handleQuickAction("extract_key_points")}
                                            disabled={isLoading}
                                            className="flex items-center gap-2 px-4 py-2 text-[10px] font-bold uppercase border border-accent/30 hover:border-accent hover:bg-accent/10 transition-all disabled:opacity-50"
                                        >
                                            <ListPlus className="w-3 h-3" />
                                            Key Points
                                        </button>
                                        <button
                                            onClick={() => handleQuickAction("extract_topics")}
                                            disabled={isLoading}
                                            className="flex items-center gap-2 px-4 py-2 text-[10px] font-bold uppercase border border-accent/30 hover:border-accent hover:bg-accent/10 transition-all disabled:opacity-50"
                                        >
                                            <ChatsCircle className="w-3 h-3" />
                                            Topics
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* NEW: Intelligent Suggestions */}
                            {suggestions.length > 0 && (
                                <div className="w-full space-y-2 pt-2">
                                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-50">Suggested Questions</div>
                                    <div className="flex flex-wrap justify-center gap-2">
                                        {suggestions.map((suggestion, index) => (
                                            <button
                                                key={index}
                                                onClick={() => setInput(suggestion)}
                                                disabled={isLoading}
                                                className="px-3 py-1.5 text-[9px] font-bold uppercase border border-border bg-black/20 hover:border-accent/50 hover:bg-accent/5 transition-all disabled:opacity-50"
                                            >
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap justify-center gap-3 pt-4">
                                {["SEMANTIC_SEARCH", "LOCAL_LLM", "ENHANCED_RAG"].map((tag) => (
                                    <span key={tag} className="text-[9px] font-bold uppercase tracking-widest px-3 py-1.5 border border-border bg-black/20 opacity-50">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </motion.div>
                    ) : (
                        <div className="max-w-4xl mx-auto w-full space-y-10">
                            {messages.map((message, idx) => (
                                <motion.div
                                    key={message.id || idx}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`flex gap-6 ${message.role === "user" ? "flex-row-reverse" : "flex-row"}`}
                                >
                                    <div className="flex-shrink-0 mt-1">
                                        <div className={`w-8 h-8 flex items-center justify-center border ${message.role === "user" ? "border-accent bg-accent text-accent-foreground" : "border-border shadow-[0_0_15px_rgba(0,0,0,0.5)]"
                                            }`}>
                                            {message.role === "user" ? <User className="w-4 h-4" /> : <Robot className="w-4 h-4" />}
                                        </div>
                                    </div>

                                    <div className={`flex-1 space-y-3 ${message.role === "user" ? "text-right" : "text-left"}`}>
                                        <div className="flex items-center gap-3 mb-1 text-[8px] font-bold uppercase tracking-widest opacity-30">
                                            {message.role === "assistant" ? <span>[AEGIS_SYSTEM]</span> : <span>[USER_ENTITY]</span>}
                                        </div>

                                        <div className={`inline-block text-[13px] leading-relaxed max-w-full text-left font-mono ${message.role === "user" ? "p-4 border border-zinc-700 bg-zinc-900/50" : "relative"
                                            }`}>
                                            {message.content ? (
                                                <div className="whitespace-pre-wrap">{message.content}</div>
                                            ) : (
                                                <div className="flex items-center gap-1 py-1">
                                                    <div className="w-1 h-1 bg-accent animate-bounce" />
                                                    <div className="w-1 h-1 bg-accent animate-bounce [animation-delay:0.2s]" />
                                                    <div className="w-1 h-1 bg-accent animate-bounce [animation-delay:0.4s]" />
                                                </div>
                                            )}
                                        </div>

                                        {message.sources && message.sources.length > 0 && (
                                            <div className="flex flex-wrap gap-2 mt-4">
                                                {message.sources.map((source, i) => (
                                                    <div key={i} className="text-[10px] p-2 border border-border bg-black/5 flex items-center gap-2 group cursor-help transition-colors hover:border-accent/30">
                                                        <FileText className="w-3 h-3 opacity-30 group-hover:text-accent" />
                                                        <span className="opacity-50">REF_P.{source.page}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            ))}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                {/* Input Dock */}
                <div className="p-6 border-t border-border bg-card/50 backdrop-blur-xl">
                    <form
                        onSubmit={handleSubmit}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`max-w-4xl mx-auto group relative transition-all ${isDragging ? "scale-[0.99]" : ""}`}
                    >
                        {isDragging && (
                            <div className="absolute inset-0 bg-accent/10 border-2 border-dashed border-accent z-40 flex items-center justify-center backdrop-blur-[2px]">
                                <div className="text-center">
                                    <UploadSimple className="w-10 h-10 text-accent mx-auto mb-2 animate-bounce" />
                                    <p className="text-accent font-bold display-text text-xl">DROP_FILES_HERE</p>
                                </div>
                            </div>
                        )}

                        <div className="relative technical-border bg-black/40 overflow-hidden shadow-2xl">
                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={files.length > 0 ? "QUERY_DOCUMENT_COLLECTION..." : "ENTRY_INPUT..."}
                                className="w-full bg-transparent text-foreground placeholder:text-zinc-700 p-6 pr-16 focus:outline-none resize-none min-h-[100px] text-sm font-mono"
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSubmit(e as any);
                                    }
                                }}
                            />

                            <div className="absolute bottom-4 right-4 flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="p-2 hover:text-accent transition-colors"
                                >
                                    <UploadSimple className="w-4 h-4" />
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileSelect}
                                    className="hidden"
                                    multiple
                                    accept=".pdf,image/*,video/*"
                                />
                                <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    disabled={!input.trim() || isLoading}
                                    type="submit"
                                    className={`p-3 border ${input.trim() && !isLoading
                                        ? "border-accent bg-accent text-accent-foreground shadow-[0_0_15px_rgba(255,237,0,0.3)]"
                                        : "border-border opacity-20"
                                        } transition-all`}
                                >
                                    {isLoading ? (
                                        <CircleNotch className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <PaperPlaneRight className="w-4 h-4" />
                                    )}
                                </motion.button>
                            </div>
                        </div>
                        <div className="mt-3 flex justify-between items-center text-[8px] uppercase font-bold tracking-[0.2em] opacity-30">
                            <span>SESSION_ID: {isMounted ? (currentSessionId?.slice(0, 12) || "NONE") : "LOADING..."}</span>
                            <div className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-green-500/50" />
                                <span>NET_ISOLATED</span>
                            </div>
                        </div>
                    </form>
                </div>
            </main>

            {/* PDF Viewer Modal */}
            {viewingFile && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
                    <div className="technical-border w-full h-full max-w-6xl overflow-hidden bg-background">
                        <PDFViewer
                            file={viewingFile}
                            onClose={() => setViewingFile(null)}
                            onSelectText={(text) => {
                                setInput(`Summarize this text from the PDF: "${text.slice(0, 1000)}${text.length > 1000 ? "..." : ""}"\n\n`);
                                setViewingFile(null);
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
