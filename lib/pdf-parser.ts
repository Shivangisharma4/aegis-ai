"use client";

/**
 * PDF Parser - Simple and reliable text extraction
 * Uses PDF.js to parse PDFs in the browser
 */

// Dynamic import for PDF.js
let pdfjsLib: any = null;
let isInitialized = false;

/**
 * Initialize PDF.js library
 */
export async function initPdfJs() {
    if (isInitialized && pdfjsLib) return pdfjsLib;

    try {
        console.log("Initializing PDF.js...");

        // Import pdfjs-dist dynamically
        const pdfjsModule = await import("pdfjs-dist");
        pdfjsLib = pdfjsModule;

        // Set worker source - use local copy for reliability
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        console.log("PDF.js initialized successfully");
        console.log("Worker source:", pdfjsLib.GlobalWorkerOptions.workerSrc);

        isInitialized = true;
        return pdfjsLib;
    } catch (error) {
        console.error("Failed to initialize PDF.js:", error);
        throw error;
    }
}

export interface TextChunk {
    text: string;
    page: number;
    index: number;
    type?: "header" | "paragraph" | "list" | "footer";
}

/**
 * Extract text from a PDF file - simplified and robust version
 */
export async function extractTextFromPDF(
    file: File,
    onProgress?: (message: string) => void
): Promise<TextChunk[]> {
    try {
        console.log("=== PDF EXTRACTION START ===");
        console.log("File:", file.name, "Size:", file.size, "Type:", file.type);

        const pdfjs = await initPdfJs();
        onProgress?.("Reading PDF file...");

        const arrayBuffer = await file.arrayBuffer();
        console.log("ArrayBuffer length:", arrayBuffer.byteLength);

        // Load the PDF document
        const loadingTask = pdfjs.getDocument({
            data: arrayBuffer,
            useWorkerFetch: false,
            isOffscreenCanvasSupported: false,
        });

        const pdf = await loadingTask.promise;
        console.log("PDF loaded successfully. Pages:", pdf.numPages);

        const chunks: TextChunk[] = [];
        let chunkIndex = 0;
        let totalCharacters = 0;

        onProgress?.(`Processing ${pdf.numPages} pages...`);

        // Extract text from each page
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            onProgress?.(`Reading page ${pageNum} of ${pdf.numPages}...`);

            try {
                const page = await pdf.getPage(pageNum);
                const textContent = await page.getTextContent();

                console.log(`Page ${pageNum}: TextContent items:`, textContent.items.length);

                // Check if we have text items
                if (!textContent.items || textContent.items.length === 0) {
                    console.warn(`Page ${pageNum}: No text items found - might be an image-based PDF`);
                    continue;
                }

                // Simple text extraction - combine all text items
                const pageText = textContent.items
                    .map((item: any) => {
                        if (item.hasOwnProperty('str')) {
                            return item.str;
                        }
                        return "";
                    })
                    .join(" ")
                    .replace(/\s+/g, " ")
                    .trim();

                console.log(`Page ${pageNum}: Extracted ${pageText.length} characters`);
                console.log(`Page ${pageNum} preview: "${pageText.substring(0, 100)}..."`);

                totalCharacters += pageText.length;

                if (pageText.length > 0) {
                    // Split into chunks of ~1500 characters (larger chunks for better context)
                    const pageChunks = splitIntoChunks(pageText, 1500);

                    for (const chunkText of pageChunks) {
                        chunks.push({
                            text: chunkText,
                            page: pageNum,
                            index: chunkIndex++,
                            type: "paragraph",
                        });
                    }
                }
            } catch (pageError) {
                console.error(`Error processing page ${pageNum}:`, pageError);
                // Continue with next page
            }
        }

        console.log("=== PDF EXTRACTION COMPLETE ===");
        console.log(`Total chunks created: ${chunks.length}`);
        console.log(`Total characters extracted: ${totalCharacters}`);

        if (chunks.length === 0) {
            console.error("NO TEXT EXTRACTED - PDF might be image-based or password-protected");
        }

        onProgress?.(`Extracted ${chunks.length} text chunks (${totalCharacters} chars)`);

        return chunks;
    } catch (error) {
        console.error("PDF extraction failed:", error);
        console.error("Error details:", error);
        throw error;
    }
}

/**
 * Split text into manageable chunks
 */
function splitIntoChunks(text: string, maxSize: number): string[] {
    const chunks: string[] = [];
    let start = 0;

    while (start < text.length) {
        let end = start + maxSize;

        // Try to break at sentence boundary
        if (end < text.length) {
            const lastPeriod = text.lastIndexOf(".", end);
            const lastQuestion = text.lastIndexOf("?", end);
            const lastExclaim = text.lastIndexOf("!", end);
            const lastNewline = text.lastIndexOf("\n", end);

            const bestBreak = Math.max(lastPeriod, lastQuestion, lastExclaim, lastNewline);

            if (bestBreak > start + maxSize / 2) {
                end = bestBreak + 1;
            }
        }

        const chunk = text.slice(start, end).trim();
        if (chunk.length > 0) {
            chunks.push(chunk);
        }

        start = end;
    }

    return chunks;
}

/**
 * Extract text from an image using basic metadata
 */
export async function extractTextFromImage(
    file: File
): Promise<TextChunk[]> {
    return [
        {
            text: `Image file: ${file.name}. Size: ${formatFileSize(file.size)}. Type: ${file.type}. This image was uploaded but text extraction requires OCR which is not currently enabled.`,
            page: 1,
            index: 0,
        },
    ];
}

/**
 * Extract metadata from video files
 */
export async function extractTextFromVideo(
    file: File
): Promise<TextChunk[]> {
    return [
        {
            text: `Video file: ${file.name}. Size: ${formatFileSize(file.size)}. Type: ${file.type}. Video content analysis is not currently supported.`,
            page: 1,
            index: 0,
        },
    ];
}

/**
 * Main function to extract text from any supported file
 */
export async function extractText(
    file: File,
    onProgress?: (message: string) => void
): Promise<TextChunk[]> {
    const fileType = file.type;

    if (fileType === "application/pdf") {
        return extractTextFromPDF(file, onProgress);
    } else if (fileType.startsWith("image/")) {
        onProgress?.("Processing image...");
        return extractTextFromImage(file);
    } else if (fileType.startsWith("video/")) {
        onProgress?.("Processing video...");
        return extractTextFromVideo(file);
    } else {
        // Try to read as text
        try {
            const text = await file.text();
            return splitIntoChunks(text, 500).map((chunk, i) => ({
                text: chunk,
                page: 1,
                index: i,
            }));
        } catch {
            return [
                {
                    text: `File: ${file.name}. Unable to extract text content.`,
                    page: 1,
                    index: 0,
                },
            ];
        }
    }
}

/**
 * Format file size for display
 */
function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
