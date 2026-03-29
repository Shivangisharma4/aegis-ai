"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { WarningCircle } from "@phosphor-icons/react";
import PDFViewer from "@/components/pdf-viewer";
import ErrorBoundary from "@/components/error-boundary";
import ChatSidebar from "@/components/chat/chat-sidebar";
import ChatMessages from "@/components/chat/chat-messages";
import ChatInput from "@/components/chat/chat-input";
import { useAIEngine } from "@/hooks/use-ai-engine";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { useDocuments } from "@/hooks/use-documents";
import { useChat } from "@/hooks/use-chat";

export default function ChatPage() {
    const { data: session } = useSession();
    const userId = session?.user?.id || "anonymous";
    const [isMounted, setIsMounted] = useState(false);

    const {
        engineStatus, engineProgress, webGPUSupported, initializeEngine,
        selectedModelId, setSelectedModelId, modelOptions,
    } = useAIEngine();

    const {
        sessions, currentSessionId, isLoadingData,
        setIsLoadingData, loadSessions, initSessions,
        handleCreateSession, switchSession, handleDeleteSession,
    } = useChatSessions(userId);

    const {
        files, isDragging, suggestions, viewingFile, setViewingFile,
        fileContentsRef, docChunks, fileInputRef,
        loadSessionDocuments, processFiles,
        removeFile, handleViewSource,
        handleDragOver, handleDragLeave, handleDrop, handleFileSelect,
    } = useDocuments(userId, currentSessionId);

    const {
        messages, input, setInput, isLoading, messagesEndRef,
        loadSessionMessages, handleQuickAction, handleSubmit,
    } = useChat({
        userId, currentSessionId, files,
        fileContentsRef, docChunks,
        initializeEngine, loadSessions,
    });

    // Mount + init sessions
    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        if (isMounted) initSessions();
    }, [isMounted, initSessions]);

    // Load session data when switching sessions
    useEffect(() => {
        if (!isMounted || !currentSessionId) return;

        setIsLoadingData(true);
        Promise.all([
            loadSessionDocuments(currentSessionId),
            loadSessionMessages(currentSessionId),
        ]).finally(() => setIsLoadingData(false));
    }, [currentSessionId, isMounted, loadSessionDocuments, loadSessionMessages, setIsLoadingData]);

    const onEngineAutoInit = () => {
        if (engineStatus === "idle") initializeEngine();
    };

    return (
        <div className="min-h-screen bg-background text-foreground selection:bg-accent selection:text-accent-foreground flex flex-col md:flex-row overflow-hidden font-mono">
            <div className="fixed inset-0 blueprint-grid opacity-20 pointer-events-none z-0" />

            <ChatSidebar
                sessions={sessions}
                currentSessionId={currentSessionId}
                isMounted={isMounted}
                engineStatus={engineStatus}
                engineProgress={engineProgress}
                files={files}
                isLoadingData={isLoadingData}
                onCreateSession={handleCreateSession}
                onSwitchSession={switchSession}
                onDeleteSession={handleDeleteSession}
                onInitializeEngine={initializeEngine}
                modelOptions={modelOptions}
                selectedModelId={selectedModelId}
                onModelChange={setSelectedModelId}
                onViewFile={handleViewSource}
                onRemoveFile={removeFile}
            />

            <main className="flex-1 relative flex flex-col z-10 min-w-0">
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

                <ErrorBoundary>
                    <ChatMessages
                        messages={messages}
                        files={files}
                        suggestions={suggestions}
                        isLoading={isLoading}
                        messagesEndRef={messagesEndRef}
                        onQuickAction={handleQuickAction}
                        onSetInput={setInput}
                    />
                </ErrorBoundary>

                <ChatInput
                    input={input}
                    isLoading={isLoading}
                    isDragging={isDragging}
                    files={files}
                    currentSessionId={currentSessionId}
                    isMounted={isMounted}
                    fileInputRef={fileInputRef}
                    onSubmit={handleSubmit}
                    onInputChange={setInput}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, onEngineAutoInit)}
                    onFileSelect={(e) => handleFileSelect(e, onEngineAutoInit)}
                />
            </main>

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
