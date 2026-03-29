"use client";

import Link from "next/link";
import { ArrowLeft, Plus, ClockCounterClockwise } from "@phosphor-icons/react";
import UserMenu from "@/components/user-menu";
import SessionList from "./session-list";
import EngineStatus from "./engine-status";
import FileList from "./file-list";
import type { ChatSession } from "@/lib/storage";
import type { InitProgress, ModelOption } from "@/lib/webllm-engine";
import type { EngineStatus as EngineStatusType, UploadedFile } from "@/types/chat";

interface ChatSidebarProps {
    sessions: ChatSession[];
    currentSessionId: string | null;
    isMounted: boolean;
    engineStatus: EngineStatusType;
    engineProgress: InitProgress | null;
    files: UploadedFile[];
    isLoadingData: boolean;
    modelOptions: ModelOption[];
    selectedModelId: string;
    onCreateSession: () => void;
    onSwitchSession: (sessionId: string) => void;
    onDeleteSession: (sessionId: string) => void;
    onInitializeEngine: (modelId?: string) => void;
    onModelChange: (modelId: string) => void;
    onViewFile: (file: UploadedFile) => void;
    onRemoveFile: (id: string) => void;
}

export default function ChatSidebar({
    sessions,
    currentSessionId,
    isMounted,
    engineStatus,
    engineProgress,
    files,
    isLoadingData,
    modelOptions,
    selectedModelId,
    onCreateSession,
    onSwitchSession,
    onDeleteSession,
    onInitializeEngine,
    onModelChange,
    onViewFile,
    onRemoveFile,
}: ChatSidebarProps) {
    return (
        <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-border bg-card/80 backdrop-blur-md flex flex-col z-20 transition-all duration-500 ease-in-out">
            <div className="hazard-stripe h-1 w-full" />

            <div className="p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <Link href="/" className="group flex items-center gap-2 text-xs font-bold tracking-tighter hover:text-accent transition-colors">
                        <span className="opacity-50 group-hover:opacity-100">[</span>
                        <ArrowLeft className="w-3 h-3" />
                        <span>EXIT_CONSOLE</span>
                        <span className="opacity-50 group-hover:opacity-100">]</span>
                    </Link>
                    <UserMenu />
                </div>

                <div className="space-y-1">
                    <h1 className="text-3xl display-text leading-none tracking-tighter">AEGIS_OS</h1>
                    <p className="text-[10px] opacity-40 uppercase tracking-[0.2em]">Local Intelligence v1.0.4</p>
                </div>

                <button
                    onClick={onCreateSession}
                    className="w-full technical-border bg-accent text-accent-foreground hover:bg-zinc-800 hover:text-white py-3 px-4 text-[10px] font-bold uppercase transition-all flex items-center justify-center gap-2 group"
                >
                    <Plus className="w-3 h-3 group-hover:rotate-90 transition-transform duration-300" />
                    INIT_NEW_CHAT
                </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col border-t border-border">
                <div className="px-6 py-4 flex items-center gap-2 bg-black/20">
                    <ClockCounterClockwise className="w-3 h-3 text-accent" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Session_History</span>
                </div>

                {isMounted && (
                    <SessionList
                        sessions={sessions}
                        currentSessionId={currentSessionId}
                        onSwitch={onSwitchSession}
                        onDelete={onDeleteSession}
                    />
                )}
            </div>

            <EngineStatus
                status={engineStatus}
                progress={engineProgress}
                onInitialize={onInitializeEngine}
                modelOptions={modelOptions}
                selectedModelId={selectedModelId}
                onModelChange={onModelChange}
            />

            <FileList
                files={files}
                isLoadingData={isLoadingData}
                onView={onViewFile}
                onRemove={onRemoveFile}
            />
        </aside>
    );
}
