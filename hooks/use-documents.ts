"use client";

import { useState, useRef, useCallback } from "react";
import { extractText, type TextChunk } from "@/lib/pdf-parser";
import {
    buildDocumentVectors,
    getSuggestions,
    removeDocumentVector,
    clearDocumentVectors,
} from "@/lib/pdf-intelligence";
import {
    saveDocument,
    getSessionDocuments,
    deleteDocument,
} from "@/lib/storage";
import { isEngineReady } from "@/lib/webllm-engine";
import type { UploadedFile } from "@/types/chat";

export function useDocuments(userId: string, currentSessionId: string | null) {
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [processingStatus, setProcessingStatus] = useState("");
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [viewingFile, setViewingFile] = useState<File | null>(null);

    const originalFiles = useRef<Map<string, File>>(new Map());
    const fileContentsRef = useRef<Map<string, string[]>>(new Map());
    const docChunks = useRef<Map<string, TextChunk[]>>(new Map());
    const fileInputRef = useRef<HTMLInputElement>(null);

    const getFileType = (file: File): "pdf" | "image" | "video" => {
        if (file.type === "application/pdf") return "pdf";
        if (file.type.startsWith("image/")) return "image";
        if (file.type.startsWith("video/")) return "video";
        return "pdf";
    };

    const loadSessionDocuments = useCallback(async (sessionId: string) => {
        clearDocumentVectors();
        docChunks.current.clear();
        fileContentsRef.current.clear();

        const savedDocs = await getSessionDocuments(sessionId);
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

        savedDocs.forEach((doc) => {
            if (doc.content && doc.content.length > 0) {
                fileContentsRef.current.set(doc.id, doc.content);

                const chunks: TextChunk[] = doc.content.map((text, index) => ({
                    text,
                    page: 1,
                    index,
                }));
                docChunks.current.set(doc.id, chunks);
                buildDocumentVectors(doc.id, chunks);
            }
        });

        if (docChunks.current.size > 0) {
            const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
            setSuggestions(getSuggestions(allChunks));
        }

        return loadedFiles;
    }, []);

    const processFiles = useCallback(async (
        fileList: File[],
        onEngineAutoInit?: () => void
    ) => {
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

            try {
                setFiles((prev) =>
                    prev.map((f) => (f.id === id ? { ...f, status: "processing" } : f))
                );

                const chunks = await extractText(file, (msg) => {
                    setProcessingStatus(msg);
                });

                const contentTexts = chunks.map((c) => c.text);
                const arrayBuffer = await file.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);

                const savedId = await saveDocument({
                    userId,
                    sessionId: currentSessionId || "legacy",
                    name: file.name,
                    type: getFileType(file),
                    size: file.size,
                    content: contentTexts,
                    data: uint8Array,
                });

                fileContentsRef.current.set(savedId, contentTexts);
                buildDocumentVectors(savedId, chunks);
                docChunks.current.set(savedId, chunks);

                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === id
                            ? { ...f, id: savedId, status: "ready" as const, chunks: chunks.length, content: contentTexts }
                            : f
                    )
                );

                originalFiles.current.set(savedId, file);
                setProcessingStatus("");

                const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
                setSuggestions(getSuggestions(allChunks));
            } catch (error) {
                console.error(`Error processing ${file.name}:`, error);
                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === id ? { ...f, status: "error" } : f
                    )
                );
                setProcessingStatus(`Error processing ${file.name}`);
            }
        }

        if (!isEngineReady() && onEngineAutoInit) {
            onEngineAutoInit();
        }
    }, [userId, currentSessionId]);

    const removeFile = useCallback(async (id: string) => {
        await deleteDocument(id);
        setFiles((prev) => prev.filter((f) => f.id !== id));
        removeDocumentVector(id);
        docChunks.current.delete(id);
        fileContentsRef.current.delete(id);

        if (docChunks.current.size > 0) {
            const allChunks: TextChunk[] = Array.from(docChunks.current.values()).flat();
            setSuggestions(getSuggestions(allChunks));
        } else {
            setSuggestions([]);
        }
    }, []);

    const handleViewSource = useCallback((doc: UploadedFile) => {
        if (originalFiles.current.has(doc.id)) {
            setViewingFile(originalFiles.current.get(doc.id)!);
            return;
        }
        alert("DOCUMENT_DATA_NOT_FOUND_IN_BUFFER\n\nThe PDF data is not available. Please re-upload the file.");
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(() => setIsDragging(false), []);

    const handleDrop = useCallback(async (e: React.DragEvent, onEngineAutoInit?: () => void) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFiles = Array.from(e.dataTransfer.files);
        await processFiles(droppedFiles, onEngineAutoInit);
    }, [processFiles]);

    const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>, onEngineAutoInit?: () => void) => {
        if (e.target.files) {
            await processFiles(Array.from(e.target.files), onEngineAutoInit);
        }
    }, [processFiles]);

    return {
        files,
        isDragging,
        processingStatus,
        suggestions,
        viewingFile,
        setViewingFile,
        fileContentsRef,
        docChunks,
        originalFiles,
        fileInputRef,
        loadSessionDocuments,
        processFiles,
        removeFile,
        handleViewSource,
        handleDragOver,
        handleDragLeave,
        handleDrop,
        handleFileSelect,
    };
}
