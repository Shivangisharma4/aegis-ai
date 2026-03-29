/// <reference types="@webgpu/types" />
"use client";

/**
 * WebLLM Engine - 100% Local AI
 * Runs small LLMs entirely in the browser via WebGPU
 * Supports multiple model tiers for speed vs quality tradeoff
 */

import * as webllm from "@mlc-ai/web-llm";

// ─── Model Tiers ─────────────────────────────────────────────
export interface ModelOption {
    id: string;
    label: string;
    description: string;
    sizeMB: number;
}

export const MODEL_OPTIONS: ModelOption[] = [
    {
        id: "SmolLM2-135M-Instruct-q0f16-MLC",
        label: "Nano",
        description: "Ultra-fast · 135M · ~360 MB",
        sizeMB: 360,
    },
    {
        id: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "Fast",
        description: "Balanced · 360M · ~376 MB",
        sizeMB: 376,
    },
    {
        id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
        label: "Smart",
        description: "Higher quality · 0.5B · ~945 MB",
        sizeMB: 945,
    },
    {
        id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        label: "Pro",
        description: "Best quality · 1B · ~879 MB",
        sizeMB: 879,
    },
];

// Default model — fast download, good quality
const DEFAULT_MODEL_ID = "SmolLM2-360M-Instruct-q4f16_1-MLC";

// ─── Engine State ────────────────────────────────────────────
let engine: webllm.MLCEngine | null = null;
let currentModelId: string | null = null;
let isInitializing = false;
let initPromise: Promise<webllm.MLCEngine> | null = null;

export interface InitProgress {
    progress: number;
    text: string;
    timeRemaining?: string;
}

/**
 * Initialize the WebLLM engine
 * Downloads and loads the model (one-time per model, cached afterwards)
 */
export async function initEngine(
    onProgress?: (progress: InitProgress) => void,
    modelId?: string
): Promise<webllm.MLCEngine> {
    const targetModel = modelId || DEFAULT_MODEL_ID;

    // Return existing engine if same model is already loaded
    if (engine && currentModelId === targetModel) return engine;

    // If switching models, reset first
    if (engine && currentModelId !== targetModel) {
        resetEngine();
    }

    // Return existing promise if already initializing same model
    if (initPromise && currentModelId === targetModel) return initPromise;

    isInitializing = true;
    currentModelId = targetModel;

    const modelOption = MODEL_OPTIONS.find((m) => m.id === targetModel);
    const sizeLabel = modelOption ? `${modelOption.sizeMB} MB` : "";

    initPromise = (async () => {
        try {
            const newEngine = await webllm.CreateMLCEngine(targetModel, {
                initProgressCallback: (report) => {
                    if (onProgress) {
                        const progress = Math.round(report.progress * 100);
                        let text = report.text;

                        if (text.includes("Loading model")) {
                            text = `Loading AI model (${sizeLabel})...`;
                        } else if (text.includes("Downloading")) {
                            text = `Downloading AI brain... ${progress}%`;
                        } else if (text.includes("Loading GPU")) {
                            text = "Activating GPU acceleration...";
                        }

                        onProgress({ progress, text });
                    }
                },
            });

            engine = newEngine;
            isInitializing = false;
            return newEngine;
        } catch (error) {
            isInitializing = false;
            initPromise = null;
            currentModelId = null;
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

    const systemPrompt =
        "You are a helpful AI assistant. Answer questions clearly and helpfully. Use bullet points for lists. Keep your answers concise but complete.";

    let userContent = query;
    if (context.length > 0) {
        const totalContext = context.join("\n\n");
        userContent = `DOCUMENT CONTENT:\n${totalContext}\n\nQUESTION: ${query}\n\nAnswer the question based on the document content above.`;
    }

    const messages: webllm.ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
    ];

    if (onToken) {
        let fullResponse = "";

        const asyncChunkGenerator = await engine.chat.completions.create({
            messages,
            temperature: 0.7,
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
        const response = await engine.chat.completions.create({
            messages,
            temperature: 0.7,
            max_tokens: 1024,
        });

        return (
            response.choices[0]?.message?.content ||
            "I couldn't generate a response."
        );
    }
}

/**
 * Get the raw engine instance for advanced usage
 */
export function getEngine(): webllm.MLCEngine | null {
    return engine;
}

/**
 * Get the currently loaded model ID
 */
export function getCurrentModelId(): string | null {
    return currentModelId;
}

/**
 * Check if engine is ready
 */
export function isEngineReady(): boolean {
    return engine !== null;
}

/**
 * Check if engine is currently initializing
 */
export function isEngineInitializing(): boolean {
    return isInitializing;
}

/**
 * Reset the engine (for model switching or testing)
 */
export function resetEngine(): void {
    engine = null;
    initPromise = null;
    isInitializing = false;
    currentModelId = null;
}
