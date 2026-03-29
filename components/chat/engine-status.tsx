"use client";

import { motion } from "framer-motion";
import { Cpu, Lightning } from "@phosphor-icons/react";
import type { InitProgress, ModelOption } from "@/lib/webllm-engine";
import type { EngineStatus as EngineStatusType } from "@/types/chat";

interface EngineStatusProps {
    status: EngineStatusType;
    progress: InitProgress | null;
    onInitialize: (modelId?: string) => void;
    modelOptions: ModelOption[];
    selectedModelId: string;
    onModelChange: (modelId: string) => void;
}

export default function EngineStatus({
    status,
    progress,
    onInitialize,
    modelOptions,
    selectedModelId,
    onModelChange,
}: EngineStatusProps) {
    const selectedModel = modelOptions.find((m) => m.id === selectedModelId);

    return (
        <div className="px-6 py-4 border-y border-border bg-black/20">
            <div className="flex items-center gap-2 mb-3">
                <Cpu className="w-3 h-3 text-accent" />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                    Engine_Status
                </span>
            </div>

            {status === "idle" && (
                <div className="space-y-3">
                    {/* Model selector */}
                    <div className="grid grid-cols-2 gap-1.5">
                        {modelOptions.map((model) => (
                            <button
                                key={model.id}
                                onClick={() => onModelChange(model.id)}
                                className={`text-left px-2.5 py-2 border transition-all ${
                                    selectedModelId === model.id
                                        ? "border-accent bg-accent/10 text-accent"
                                        : "border-border/50 text-muted-foreground hover:border-border"
                                }`}
                            >
                                <div className="flex items-center gap-1.5">
                                    {(model.label === "Nano" || model.label === "Fast") && (
                                        <Lightning className="w-2.5 h-2.5" weight="fill" />
                                    )}
                                    <span className="text-[10px] font-bold uppercase">
                                        {model.label}
                                    </span>
                                </div>
                                <span className="text-[8px] opacity-70 block mt-0.5">
                                    {model.description}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Boot button */}
                    <button
                        onClick={() => onInitialize(selectedModelId)}
                        className="w-full border border-accent/30 text-accent text-[10px] py-3 px-4 hover:bg-accent hover:text-accent-foreground transition-all uppercase font-bold"
                    >
                        BOOT_AI_ENGINE ({selectedModel?.sizeMB ?? "?"} MB)
                    </button>
                </div>
            )}

            {status === "loading" && progress && (
                <div className="space-y-2">
                    <div className="flex justify-between text-[8px] uppercase font-bold">
                        <span className="text-accent">{progress.text}</span>
                        <span>{progress.progress}%</span>
                    </div>
                    <div className="h-0.5 bg-border overflow-hidden">
                        <motion.div
                            className="h-full bg-accent"
                            initial={{ width: "0%" }}
                            animate={{ width: `${progress.progress}%` }}
                        />
                    </div>
                </div>
            )}

            {status === "ready" && (
                <div className="flex items-center gap-2 py-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                    <span className="text-[10px] font-bold text-green-500 uppercase">
                        SYS_READY
                    </span>
                    <span className="text-[8px] text-muted-foreground ml-auto uppercase">
                        {selectedModel?.label}
                    </span>
                </div>
            )}
        </div>
    );
}
