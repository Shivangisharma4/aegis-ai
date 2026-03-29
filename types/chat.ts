import type { TextChunk } from "@/lib/pdf-parser";

export interface Message {
    id: string;
    role: "user" | "assistant";
    content: string;
    sources?: { text: string; page: number; score: number }[];
    timestamp: Date;
    isStreaming?: boolean;
}

export interface UploadedFile {
    id: string;
    name: string;
    type: "pdf" | "image" | "video";
    size: number;
    chunks?: number;
    content?: string[];
    status: "uploading" | "processing" | "ready" | "error";
    file?: File;
}

export type EngineStatus = "idle" | "checking" | "loading" | "ready" | "error";
