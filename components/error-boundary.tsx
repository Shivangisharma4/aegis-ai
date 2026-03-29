"use client";

import React from "react";
import { WarningCircle } from "@phosphor-icons/react";

interface ErrorBoundaryProps {
    children: React.ReactNode;
    fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error("ErrorBoundary caught:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;

            return (
                <div className="min-h-[200px] flex flex-col items-center justify-center gap-4 p-8 border border-red-500/30 bg-red-500/5 m-4">
                    <WarningCircle className="w-8 h-8 text-red-500" />
                    <div className="text-center space-y-2">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-red-500">SYSTEM_ERROR</h3>
                        <p className="text-[10px] opacity-50 max-w-md">
                            {this.state.error?.message || "An unexpected error occurred."}
                        </p>
                    </div>
                    <button
                        onClick={() => this.setState({ hasError: false, error: null })}
                        className="px-4 py-2 text-[10px] font-bold uppercase border border-red-500/30 hover:bg-red-500/10 transition-all"
                    >
                        RETRY
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
