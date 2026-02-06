/// <reference types="@webgpu/types" />
"use client";

/**
 * WebLLM Engine - 100% Local AI
 * Runs Llama 3.2 1B entirely in the browser
 */

import * as webllm from "@mlc-ai/web-llm";

// Model configuration - using smallest, fastest model
const MODEL_ID = "Llama-3.2-1B-Instruct-q4f32_1-MLC";

// Engine instance
let engine: webllm.MLCEngine | null = null;
let isInitializing = false;
let initPromise: Promise<webllm.MLCEngine> | null = null;

export interface InitProgress {
    progress: number;
    text: string;
    timeRemaining?: string;
}

/**
 * Initialize the WebLLM engine
 * Downloads and loads the model (one-time, cached afterwards)
 */
export async function initEngine(
    onProgress?: (progress: InitProgress) => void
): Promise<webllm.MLCEngine> {
    // Return existing engine if already loaded
    if (engine) return engine;

    // Return existing promise if already initializing
    if (initPromise) return initPromise;

    isInitializing = true;

    initPromise = (async () => {
        try {
            // Create engine with progress callback
            const newEngine = await webllm.CreateMLCEngine(MODEL_ID, {
                initProgressCallback: (report) => {
                    if (onProgress) {
                        const progress = Math.round(report.progress * 100);
                        let text = report.text;

                        // Make progress text more user-friendly
                        if (text.includes("Loading model")) {
                            text = "Loading AI model...";
                        } else if (text.includes("Downloading")) {
                            text = `Downloading AI brain... ${progress}%`;
                        } else if (text.includes("Loading GPU")) {
                            text = "Activating GPU acceleration...";
                        }

                        onProgress({
                            progress,
                            text,
                        });
                    }
                },
            });

            engine = newEngine;
            isInitializing = false;
            return newEngine;
        } catch (error) {
            isInitializing = false;
            initPromise = null;
            throw error;
        }
    })();

    return initPromise;
}

/**
 * Check if WebGPU is supported
 */
export async function checkWebGPUSupport(): Promise<boolean> {
    if (typeof navigator === "undefined") return false;

    try {
        const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
        if (!gpu) return false;

        const adapter = await gpu.requestAdapter();
        return adapter !== null;
    } catch {
        return false;
    }
}

/**
 * Generate a response using the local LLM
 */
export async function generateResponse(
    query: string,
    context: string[],
    onToken?: (token: string) => void
): Promise<string> {
    if (!engine) {
        throw new Error("Engine not initialized. Call initEngine() first.");
    }

    // Simple, clear prompt for the local model
    const systemPrompt = "You are a helpful AI assistant. Answer questions clearly and helpfully. Use bullet points for lists. Keep your answers concise but complete.";

    let userContent = query;
    if (context.length > 0) {
        // Include document context
        const totalContext = context.join("\n\n");
        userContent = `DOCUMENT CONTENT:\n${totalContext}\n\nQUESTION: ${query}\n\nAnswer the question based on the document content above.`;
    }

    const messages: webllm.ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
    ];

    if (onToken) {
        // Streaming mode
        let fullResponse = "";

        const asyncChunkGenerator = await engine.chat.completions.create({
            messages,
            temperature: 0.8,
            max_tokens: 1024,
            stream: true,
        });

        for await (const chunk of asyncChunkGenerator) {
            const token = chunk.choices[0]?.delta?.content || "";
            if (token) {
                fullResponse += token;
                onToken(token);
            }
        }

        return fullResponse;
    } else {
        // Non-streaming mode
        const response = await engine.chat.completions.create({
            messages,
            temperature: 0.8,
            max_tokens: 1024,
        });

        return response.choices[0]?.message?.content || "I couldn't generate a response.";
    }
}

/**
 * Get the raw engine instance for advanced usage
 */
export function getEngine(): webllm.MLCEngine | null {
    return engine;
}

/**
 * Check if engine is ready
 */
export function isEngineReady(): boolean {
    const ready = engine !== null;
    console.log("isEngineReady check:", ready);
    return ready;
}

/**
 * Check if engine is currently initializing
 */
export function isEngineInitializing(): boolean {
    return isInitializing;
}

/**
 * Reset the engine (for testing)
 */
export function resetEngine(): void {
    engine = null;
    initPromise = null;
    isInitializing = false;
}
