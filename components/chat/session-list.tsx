"use client";

import { Trash } from "@phosphor-icons/react";
import type { ChatSession } from "@/lib/storage";

interface SessionListProps {
    sessions: ChatSession[];
    currentSessionId: string | null;
    onSwitch: (sessionId: string) => void;
    onDelete: (sessionId: string) => void;
}

export default function SessionList({ sessions, currentSessionId, onSwitch, onDelete }: SessionListProps) {
    return (
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 space-y-1 py-2">
            {sessions.map((s) => (
                <div
                    key={s.id}
                    className={`group flex items-center gap-2 px-3 py-2 text-[10px] uppercase font-bold cursor-pointer transition-all border ${currentSessionId === s.id
                        ? "bg-accent/10 border-accent text-accent"
                        : "border-transparent hover:bg-zinc-900 text-zinc-500 hover:text-zinc-200"
                        }`}
                    onClick={() => onSwitch(s.id)}
                >
                    <div className="flex-1 truncate">
                        {s.title}
                    </div>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete(s.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 transition-all"
                    >
                        <Trash className="w-3 h-3" />
                    </button>
                </div>
            ))}
        </div>
    );
}
