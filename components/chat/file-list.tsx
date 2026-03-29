"use client";

import { motion, AnimatePresence } from "framer-motion";
import { FileText, Image as ImageIcon, Video, UploadSimple, Eye, X } from "@phosphor-icons/react";
import type { UploadedFile } from "@/types/chat";

interface FileListProps {
    files: UploadedFile[];
    isLoadingData: boolean;
    onView: (file: UploadedFile) => void;
    onRemove: (id: string) => void;
}

function FileIcon({ type }: { type: string }) {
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
}

export default function FileList({ files, isLoadingData, onView, onRemove }: FileListProps) {
    return (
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
                                        onClick={() => onView(file)}
                                        className="p-1.5 hover:text-accent transition-colors"
                                        title="View Source"
                                    >
                                        <Eye className="w-3 h-3" />
                                    </button>
                                )}
                                <button
                                    onClick={() => onRemove(file.id)}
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
    );
}
