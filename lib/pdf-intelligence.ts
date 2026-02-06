"use client";

/**
 * PDF Intelligence Module
 * Provides semantic search, document analysis, and smart agent capabilities
 * 100% local processing using TF-IDF and local LLM
 */

import { generateResponse } from "./webllm-engine";
import type { TextChunk } from "./pdf-parser";

// ============= SEMANTIC SEARCH (TF-IDF) =============

interface DocumentVector {
    docId: string;
    chunks: TextChunk[];
    tfidfMatrix: Map<string, number[]>;
    idf: Map<string, number>;
    terms: string[];
}

const documentVectors = new Map<string, DocumentVector>();

/**
 * Tokenize text into terms (lowercase, remove punctuation, filter stopwords)
 */
function tokenize(text: string): string[] {
    const stopwords = new Set([
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
        "of", "with", "by", "from", "as", "is", "was", "are", "were", "been",
        "be", "have", "has", "had", "do", "does", "did", "will", "would",
        "could", "should", "may", "might", "must", "shall", "can", "this",
        "that", "these", "those", "it", "its", "i", "you", "he", "she", "we",
        "they", "what", "which", "who", "when", "where", "why", "how"
    ]);

    return text
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .split(/\s+/)
        .filter(word => word.length > 2 && !stopwords.has(word));
}

/**
 * Calculate Term Frequency for a document
 */
function calculateTF(terms: string[]): Map<string, number> {
    const tf = new Map<string, number>();
    const totalTerms = terms.length;

    for (const term of terms) {
        tf.set(term, (tf.get(term) || 0) + 1);
    }

    for (const [term, count] of tf.entries()) {
        tf.set(term, count / totalTerms);
    }

    return tf;
}

/**
 * Calculate Inverse Document Frequency across all chunks
 */
function calculateIDF(documents: TextChunk[][]): Map<string, number> {
    const idf = new Map<string, number>();
    const totalDocs = documents.length;
    const docFreq = new Map<string, number>();

    for (const chunks of documents) {
        const uniqueTerms = new Set<string>();
        for (const chunk of chunks) {
            const terms = tokenize(chunk.text);
            for (const term of terms) {
                uniqueTerms.add(term);
            }
        }
        for (const term of uniqueTerms) {
            docFreq.set(term, (docFreq.get(term) || 0) + 1);
        }
    }

    for (const [term, freq] of docFreq.entries()) {
        idf.set(term, Math.log(totalDocs / (1 + freq)));
    }

    return idf;
}

/**
 * Build TF-IDF vectors for a document
 */
export function buildDocumentVectors(docId: string, chunks: TextChunk[]): void {
    const allTerms = new Set<string>();
    for (const chunk of chunks) {
        const terms = tokenize(chunk.text);
        for (const term of terms) {
            allTerms.add(term);
        }
    }

    const terms = Array.from(allTerms);
    const tfVectors: number[][] = [];

    for (const chunk of chunks) {
        const chunkTerms = tokenize(chunk.text);
        const tf = calculateTF(chunkTerms);
        const vector: number[] = [];

        for (const term of terms) {
            vector.push(tf.get(term) || 0);
        }
        tfVectors.push(vector);
    }

    const idf = calculateIDF([chunks]);
    const tfidfMatrix = new Map<string, number[]>();

    for (let i = 0; i < terms.length; i++) {
        const term = terms[i];
        const chunkScores: number[] = [];

        for (let j = 0; j < chunks.length; j++) {
            const tf = tfVectors[j][i];
            const idfScore = idf.get(term) || 0;
            chunkScores.push(tf * idfScore);
        }

        tfidfMatrix.set(term, chunkScores);
    }

    documentVectors.set(docId, {
        docId,
        chunks,
        tfidfMatrix,
        idf,
        terms,
    });
}

/**
 * Semantic search using TF-IDF cosine similarity
 */
export function semanticSearch(
    query: string,
    docId: string,
    limit: number = 5
): Array<{ chunk: TextChunk; score: number }> {
    const docVector = documentVectors.get(docId);
    if (!docVector) {
        return simpleKeywordSearch(query, docId, limit);
    }

    const queryTerms = tokenize(query);
    const queryTF = calculateTF(queryTerms);

    const queryVector: number[] = [];
    for (const term of docVector.terms) {
        const tf = queryTF.get(term) || 0;
        const idf = docVector.idf.get(term) || 0;
        queryVector.push(tf * idf);
    }

    const scores: Array<{ index: number; score: number }> = [];

    for (let i = 0; i < docVector.chunks.length; i++) {
        let dotProduct = 0;
        let queryMagnitude = 0;
        let docMagnitude = 0;

        for (let j = 0; j < docVector.terms.length; j++) {
            const chunkScores = docVector.tfidfMatrix.get(docVector.terms[j]);
            const queryScore = queryVector[j];
            const docScore = chunkScores?.[i] || 0;

            dotProduct += queryScore * docScore;
            queryMagnitude += queryScore * queryScore;
            docMagnitude += docScore * docScore;
        }

        const magnitude = Math.sqrt(queryMagnitude) * Math.sqrt(docMagnitude);
        const similarity = magnitude > 0 ? dotProduct / magnitude : 0;

        if (similarity > 0) {
            scores.push({ index: i, score: similarity });
        }
    }

    scores.sort((a, b) => b.score - a.score);

    return scores
        .slice(0, limit)
        .map(s => ({ chunk: docVector.chunks[s.index], score: s.score }));
}

/**
 * Fallback simple keyword search
 */
function simpleKeywordSearch(
    query: string,
    docId: string,
    limit: number
): Array<{ chunk: TextChunk; score: number }> {
    const docVector = documentVectors.get(docId);
    if (!docVector) return [];

    const keywords = tokenize(query);
    const scores: Array<{ index: number; score: number }> = [];

    for (let i = 0; i < docVector.chunks.length; i++) {
        const chunkText = docVector.chunks[i].text.toLowerCase();
        let score = 0;

        for (const keyword of keywords) {
            if (chunkText.includes(keyword)) {
                score += 1;
                if (chunkText.includes(keyword)) {
                    score += 0.5;
                }
            }
        }

        if (score > 0) {
            scores.push({ index: i, score });
        }
    }

    scores.sort((a, b) => b.score - a.score);

    return scores
        .slice(0, limit)
        .map(s => ({ chunk: docVector.chunks[s.index], score: s.score }));
}

/**
 * Multi-document semantic search
 */
export function multiDocumentSearch(
    query: string,
    allChunks: Map<string, TextChunk[]>,
    limit: number = 5
): Array<{ chunk: TextChunk; docId: string; score: number }> {
    const allResults: Array<{ chunk: TextChunk; docId: string; score: number }> = [];

    for (const [docId, chunks] of allChunks.entries()) {
        const results = semanticSearch(query, docId, limit);
        for (const result of results) {
            allResults.push({
                chunk: result.chunk,
                docId,
                score: result.score,
            });
        }
    }

    allResults.sort((a, b) => b.score - a.score);

    return allResults.slice(0, limit);
}

// ============= SMART PDF AGENT =============

export type AgentAction =
    | "summarize"
    | "analyze"
    | "extract_key_points"
    | "extract_topics"
    | "answer_questions"
    | "compare";

export interface AgentTask {
    action: AgentAction;
    content?: string;
    context?: string[];
    onProgress?: (message: string) => void;
    onToken?: (token: string) => void;
}

/**
 * Generate an optimized prompt for the AI agent
 */
function getAgentPrompt(action: AgentAction, content?: string, context?: string[]): string {
    var basePrompt = "You are a helpful AI assistant that analyzes documents.";

    var summarizePrompt = basePrompt + " Please provide a summary of the document. Include the main points and key takeaways.";

    var analyzePrompt = basePrompt + " Please analyze this document. Discuss its structure, main themes, and key points.";

    var keyPointsPrompt = basePrompt + " Please extract and list the key points from this document.";

    var topicsPrompt = basePrompt + " Please identify and list the main topics covered in this document.";

    var questionPrompt = basePrompt + " ";
    if (content) {
        questionPrompt += "Question: " + content + "\n\n";
    }
    questionPrompt += "Please answer the question based on the document.";

    var comparePrompt = basePrompt + " Please compare the content across the documents.";

    var actionPrompts: Record<AgentAction, string> = {
        summarize: summarizePrompt,
        analyze: analyzePrompt,
        extract_key_points: keyPointsPrompt,
        extract_topics: topicsPrompt,
        answer_questions: questionPrompt,
        compare: comparePrompt
    };

    var prompt = actionPrompts[action];

    if (context && context.length > 0) {
        var contextText = context.join("\n\n---\n\n");
        prompt += "\n\nDOCUMENT:\n" + contextText;
    }

    return prompt;
}

/**
 * Execute an agent task using the local LLM
 */
export async function executeAgentTask(
    task: AgentTask,
    engine: any
): Promise<string> {
    const { action, content, context, onProgress, onToken } = task;

    onProgress?.("Preparing " + action + " analysis...");

    const prompt = getAgentPrompt(action, content, context);

    onProgress?.("Generating " + action + "...");

    let fullResponse = "";

    if (onToken) {
        const asyncChunkGenerator = await engine.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
            max_tokens: 2048,
            stream: true,
        });

        for await (const chunk of asyncChunkGenerator) {
            const token = chunk.choices[0]?.delta?.content || "";
            if (token) {
                fullResponse += token;
                onToken(token);
            }
        }
    } else {
        const response = await engine.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
            max_tokens: 2048,
        });

        fullResponse = response.choices[0]?.message?.content || "";
    }

    return fullResponse;
}

/**
 * Auto-summarize document on upload
 */
export async function autoSummarizeDocument(
    docId: string,
    chunks: TextChunk[],
    engine: any,
    onProgress?: (msg: string) => void
): Promise<string> {
    onProgress?.("Analyzing document structure...");

    const overviewChunks: string[] = [];

    const introCount = Math.min(3, chunks.length);
    for (let i = 0; i < introCount; i++) {
        overviewChunks.push("[Page " + chunks[i].page + "] " + chunks[i].text);
    }

    if (chunks.length > 10) {
        const midIndex = Math.floor(chunks.length / 2);
        overviewChunks.push("[Page " + chunks[midIndex].page + "] " + chunks[midIndex].text);
    }

    const conclusionStart = Math.max(0, chunks.length - 3);
    for (let i = conclusionStart; i < chunks.length; i++) {
        overviewChunks.push("[Page " + chunks[i].page + "] " + chunks[i].text);
    }

    onProgress?.("Generating summary...");

    const result = await executeAgentTask(
        {
            action: "summarize",
            context: overviewChunks,
            onProgress: onProgress || (() => {}),
        },
        engine
    );

    return result;
}

/**
 * Get intelligent suggestions for what the user might want to ask
 */
export function getSuggestions(chunks: TextChunk[]): string[] {
    const suggestions: string[] = [];

    const allText = chunks.map(c => c.text).join(" ").toLowerCase();

    const genericSuggestions = [
        "Summarize this document",
        "What are the key points?",
        "What topics are covered?",
    ];

    if (allText.includes("conclusion") || allText.includes("result")) {
        suggestions.push("What are the main conclusions?");
    }

    if (allText.includes("method") || allText.includes("approach")) {
        suggestions.push("Explain the methodology used");
    }

    if (allText.includes("data") || allText.includes("analysis")) {
        suggestions.push("What data is presented?");
    }

    if (allText.includes("recommendation")) {
        suggestions.push("What are the recommendations?");
    }

    if (suggestions.length < 3) {
        suggestions.push(...genericSuggestions.slice(0, 3 - suggestions.length));
    }

    return suggestions.slice(0, 5);
}

/**
 * Clear document vectors (call when switching sessions)
 */
export function clearDocumentVectors(): void {
    documentVectors.clear();
}

/**
 * Remove a specific document from the vector store
 */
export function removeDocumentVector(docId: string): void {
    documentVectors.delete(docId);
}
