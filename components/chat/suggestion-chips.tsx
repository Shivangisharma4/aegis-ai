"use client";

interface SuggestionChipsProps {
    suggestions: string[];
    isLoading: boolean;
    onSelect: (suggestion: string) => void;
}

export default function SuggestionChips({ suggestions, isLoading, onSelect }: SuggestionChipsProps) {
    if (suggestions.length === 0) return null;

    return (
        <div className="w-full space-y-2 pt-2">
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-50">Suggested Questions</div>
            <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((suggestion, index) => (
                    <button
                        key={index}
                        onClick={() => onSelect(suggestion)}
                        disabled={isLoading}
                        className="px-3 py-1.5 text-[9px] font-bold uppercase border border-border bg-black/20 hover:border-accent/50 hover:bg-accent/5 transition-all disabled:opacity-50"
                    >
                        {suggestion}
                    </button>
                ))}
            </div>
        </div>
    );
}
