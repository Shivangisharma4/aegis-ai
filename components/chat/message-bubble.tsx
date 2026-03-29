"use client";

import { motion } from "framer-motion";
import { User, Robot, FileText } from "@phosphor-icons/react";
import type { Message } from "@/types/chat";

interface MessageBubbleProps {
    message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
    return (
        <motion.div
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
    );
}
