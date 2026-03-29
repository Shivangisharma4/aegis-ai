"use client";

import { FileText, ChartBar, ListPlus, ChatsCircle } from "@phosphor-icons/react";
import type { AgentAction } from "@/lib/pdf-intelligence";

interface QuickActionsProps {
    isLoading: boolean;
    onAction: (action: AgentAction) => void;
}

const actions: { action: AgentAction; label: string; icon: typeof FileText }[] = [
    { action: "summarize", label: "Summarize", icon: FileText },
    { action: "analyze", label: "Analyze", icon: ChartBar },
    { action: "extract_key_points", label: "Key Points", icon: ListPlus },
    { action: "extract_topics", label: "Topics", icon: ChatsCircle },
];

export default function QuickActions({ isLoading, onAction }: QuickActionsProps) {
    return (
        <div className="w-full space-y-3 pt-4">
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-50">Quick Actions</div>
            <div className="flex flex-wrap justify-center gap-2">
                {actions.map(({ action, label, icon: Icon }) => (
                    <button
                        key={action}
                        onClick={() => onAction(action)}
                        disabled={isLoading}
                        className="flex items-center gap-2 px-4 py-2 text-[10px] font-bold uppercase border border-accent/30 hover:border-accent hover:bg-accent/10 transition-all disabled:opacity-50"
                    >
                        <Icon className="w-3 h-3" />
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}
