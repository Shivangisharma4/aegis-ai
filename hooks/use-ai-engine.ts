"use client";

import { useState, useEffect, useCallback } from "react";
import {
    initEngine,
    isEngineReady,
    checkWebGPUSupport,
    getCurrentModelId,
    MODEL_OPTIONS,
    type InitProgress,
} from "@/lib/webllm-engine";
import type { EngineStatus } from "@/types/chat";

export function useAIEngine() {
    const [engineStatus, setEngineStatus] = useState<EngineStatus>("idle");
    const [engineProgress, setEngineProgress] = useState<InitProgress | null>(null);
    const [webGPUSupported, setWebGPUSupported] = useState<boolean | null>(null);
    const [selectedModelId, setSelectedModelId] = useState(MODEL_OPTIONS[1].id); // "Fast" default

    useEffect(() => {
        checkWebGPUSupport().then(setWebGPUSupported);

        if (isEngineReady()) {
            setEngineStatus("ready");
            const current = getCurrentModelId();
            if (current) setSelectedModelId(current);
        } else {
            setEngineStatus("idle");
        }
    }, []);

    const initializeEngine = useCallback(async (modelId?: string) => {
        if (engineStatus === "loading") return;

        const targetModel = modelId || selectedModelId;

        // If already ready with the same model, skip
        if (isEngineReady() && getCurrentModelId() === targetModel) return;

        setEngineStatus("loading");
        setEngineProgress({ progress: 0, text: "Starting AI engine..." });

        try {
            await initEngine((progress) => {
                setEngineProgress(progress);
            }, targetModel);
            setEngineStatus("ready");
            setEngineProgress(null);
        } catch (error) {
            console.error("Failed to initialize engine:", error);
            setEngineStatus("error");
            setEngineProgress(null);
        }
    }, [engineStatus, selectedModelId]);

    return {
        engineStatus,
        engineProgress,
        webGPUSupported,
        initializeEngine,
        selectedModelId,
        setSelectedModelId,
        modelOptions: MODEL_OPTIONS,
    };
}
