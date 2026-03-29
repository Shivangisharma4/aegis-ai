"use client";

import { motion } from "framer-motion";
import { Sparkle } from "@phosphor-icons/react";
import MessageBubble from "./message-bubble";
import QuickActions from "./quick-actions";
import SuggestionChips from "./suggestion-chips";
import type { Message, UploadedFile } from "@/types/chat";
import type { AgentAction } from "@/lib/pdf-intelligence";

interface ChatMessagesProps {
    messages: Message[];
    files: UploadedFile[];
    suggestions: string[];
    isLoading: boolean;
    messagesEndRef: React.RefObject<HTMLDivElement | null>;
    onQuickAction: (action: AgentAction) => void;
    onSetInput: (input: string) => void;
}

export default function ChatMessages({
    messages,
    files,
    suggestions,
    isLoading,
    messagesEndRef,
    onQuickAction,
    onSetInput,
}: ChatMessagesProps) {
    return (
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

                    {files.length > 0 && (
                        <QuickActions isLoading={isLoading} onAction={onQuickAction} />
                    )}

                    <SuggestionChips
                        suggestions={suggestions}
                        isLoading={isLoading}
                        onSelect={onSetInput}
                    />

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
                        <MessageBubble key={message.id || idx} message={message} />
                    ))}
                    <div ref={messagesEndRef} />
                </div>
            )}
        </div>
    );
}
