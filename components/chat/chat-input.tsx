"use client";

import { motion } from "framer-motion";
import { PaperPlaneRight, UploadSimple, CircleNotch } from "@phosphor-icons/react";
import type { UploadedFile } from "@/types/chat";

interface ChatInputProps {
    input: string;
    isLoading: boolean;
    isDragging: boolean;
    files: UploadedFile[];
    currentSessionId: string | null;
    isMounted: boolean;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    onSubmit: (e: React.FormEvent) => void;
    onInputChange: (value: string) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: React.DragEvent) => void;
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function ChatInput({
    input,
    isLoading,
    isDragging,
    files,
    currentSessionId,
    isMounted,
    fileInputRef,
    onSubmit,
    onInputChange,
    onDragOver,
    onDragLeave,
    onDrop,
    onFileSelect,
}: ChatInputProps) {
    return (
        <div className="p-6 border-t border-border bg-card/50 backdrop-blur-xl">
            <form
                onSubmit={onSubmit}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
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
                        onChange={(e) => onInputChange(e.target.value)}
                        placeholder={files.length > 0 ? "QUERY_DOCUMENT_COLLECTION..." : "ENTRY_INPUT..."}
                        className="w-full bg-transparent text-foreground placeholder:text-zinc-700 p-6 pr-16 focus:outline-none resize-none min-h-[100px] text-sm font-mono"
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                onSubmit(e as any);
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
                            onChange={onFileSelect}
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
    );
}
