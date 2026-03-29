"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { generateResponse, isEngineReady, getEngine } from "@/lib/webllm-engine";
import {
    semanticSearch,
    multiDocumentSearch,
    executeAgentTask,
    type AgentAction,
} from "@/lib/pdf-intelligence";
import { saveMessage, getSessionMessages } from "@/lib/storage";
import type { TextChunk } from "@/lib/pdf-parser";
import type { Message, UploadedFile } from "@/types/chat";

interface UseChatOptions {
    userId: string;
    currentSessionId: string | null;
    files: UploadedFile[];
    fileContentsRef: React.MutableRefObject<Map<string, string[]>>;
    docChunks: React.MutableRefObject<Map<string, TextChunk[]>>;
    initializeEngine: () => Promise<void>;
    loadSessions: () => Promise<any>;
}

export function useChat({
    userId,
    currentSessionId,
    files,
    fileContentsRef,
    docChunks,
    initializeEngine,
    loadSessions,
}: UseChatOptions) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [streamingContent, setStreamingContent] = useState("");

    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, streamingContent]);

    const loadSessionMessages = useCallback(async (sessionId: string) => {
        const savedMessages = await getSessionMessages(sessionId);
        const loadedMessages: Message[] = savedMessages.map((msg) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            sources: msg.sources,
            timestamp: msg.createdAt,
        }));
        setMessages(loadedMessages);
        return loadedMessages;
    }, []);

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

    const handleQuickAction = useCallback(async (action: AgentAction) => {
        if (!currentSessionId || docChunks.current.size === 0) {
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

        const assistantId = `msg_${Date.now()}_assistant`;
        setMessages((prev) => [
            ...prev,
            { id: assistantId, role: "assistant", content: "", timestamp: new Date(), isStreaming: true },
        ]);

        try {
            if (!isEngineReady()) {
                await initializeEngine();
            }

            const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
            const contextChunks = allChunks.map((c: TextChunk) => c.text);

            if (contextChunks.length === 0) {
                throw new Error("No document content available for analysis");
            }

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
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === assistantId ? { ...m, content: fullResponse } : m
                            )
                        );
                    },
                },
                engine
            );

            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId ? { ...m, content: fullResponse, isStreaming: false } : m
                )
            );

            await saveMessage({ id: assistantId, userId, sessionId: currentSessionId, role: "assistant", content: fullResponse });
            await saveMessage({ id: userMessage.id, userId, sessionId: currentSessionId, role: "user", content: userMessage.content });
        } catch (error) {
            console.error("Error executing quick action:", error);
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId ? { ...m, content: "I encountered an error. Please try again.", isStreaming: false } : m
                )
            );
        } finally {
            setIsLoading(false);
            setStreamingContent("");
        }
    }, [currentSessionId, userId, docChunks, initializeEngine]);

    const handleSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage: Message = {
            id: `msg_${Date.now()}`,
            role: "user",
            content: input,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);

        if (currentSessionId) {
            await saveMessage({ id: userMessage.id, userId, sessionId: currentSessionId, role: "user", content: userMessage.content });
            if (messages.length === 0) {
                await loadSessions();
            }
        }

        const currentInput = input;
        setInput("");
        setIsLoading(true);
        setStreamingContent("");

        const assistantId = `msg_${Date.now()}_assistant`;
        setMessages((prev) => [
            ...prev,
            { id: assistantId, role: "assistant", content: "", timestamp: new Date(), isStreaming: true },
        ]);

        try {
            if (!isEngineReady()) {
                await initializeEngine();
            }

            let context: string[] = [];
            const isSummaryQuery = /^(summarize|analyse|analyze|key points|topics|what is|describe)/i.test(currentInput);

            if (docChunks.current.size > 0) {
                if (isSummaryQuery) {
                    const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
                    context = allChunks.map(c => `[Page ${c.page}] ${c.text}`);
                } else {
                    const results = multiDocumentSearch(currentInput, docChunks.current, 10);
                    context = results.map(r => `[Page ${r.chunk.page}] ${r.chunk.text}`);
                }
            } else {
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

                let allChunks: string[] = [];
                fileContentsRef.current.forEach((chunks) => {
                    allChunks.push(...chunks);
                });

                if (allChunks.length === 0 && files.length > 0) {
                    files.forEach(f => {
                        if (f.status === "ready" && f.content && f.content.length > 0) {
                            allChunks.push(...f.content);
                        }
                    });
                }

                context = getRelevantChunks(currentInput, allChunks);
            }

            let fullResponse = "";
            await generateResponse(currentInput, context, (token) => {
                fullResponse += token;
                setStreamingContent(fullResponse);
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === assistantId ? { ...m, content: fullResponse } : m
                    )
                );
            });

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
                        ? { ...m, content: fullResponse, isStreaming: false, sources: finalSources }
                        : m
                )
            );

            if (currentSessionId) {
                await saveMessage({
                    id: assistantId, userId, sessionId: currentSessionId, role: "assistant",
                    content: fullResponse, sources: finalSources,
                });
            }
        } catch (error) {
            console.error("Error generating response:", error);
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? { ...m, content: "I encountered an error generating a response. Please try again.", isStreaming: false }
                        : m
                )
            );
        } finally {
            setIsLoading(false);
            setStreamingContent("");
        }
    }, [input, isLoading, currentSessionId, userId, messages.length, files, fileContentsRef, docChunks, initializeEngine, loadSessions]);

    return {
        messages,
        setMessages,
        input,
        setInput,
        isLoading,
        streamingContent,
        messagesEndRef,
        loadSessionMessages,
        handleQuickAction,
        handleSubmit,
    };
}
