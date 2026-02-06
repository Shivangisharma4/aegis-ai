"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { SignIn, SignOut, User, CaretDown, Sparkle } from "@phosphor-icons/react";

export default function UserMenu() {
    const { data: session, status } = useSession();
    const [isOpen, setIsOpen] = useState(false);

    if (status === "loading") {
        return (
            <div className="w-8 h-8 rounded-full bg-zinc-800 animate-pulse" />
        );
    }

    if (!session) {
        return (
            <motion.button
                onClick={() => signIn("google")}
                className="technical-border flex items-center gap-2 px-6 py-2 bg-accent text-accent-foreground text-[10px] font-bold uppercase"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
            >
                <SignIn className="w-3 h-3" />
                INIT_LOGIN
            </motion.button>
        );
    }

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-3 p-1 border border-border bg-black/40 hover:border-accent transition-colors"
            >
                {session.user?.image ? (
                    <img
                        src={session.user.image}
                        alt={session.user.name || "User"}
                        className="w-6 h-6 grayscale hover:grayscale-0 transition-all border border-border"
                    />
                ) : (
                    <div className="w-6 h-6 bg-accent flex items-center justify-center">
                        <User className="w-3 h-3 text-accent-foreground" />
                    </div>
                )}
                <CaretDown className={`w-3 h-3 text-zinc-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <>
                        <div
                            className="fixed inset-0 z-40"
                            onClick={() => setIsOpen(false)}
                        />

                        <motion.div
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="absolute right-0 top-full mt-4 w-64 technical-border bg-[#0A0A0A] shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-50 overflow-hidden font-mono"
                        >
                            <div className="hazard-stripe h-1 w-full" />

                            <div className="p-4 bg-black/40 flex items-center gap-4">
                                {session.user?.image ? (
                                    <img
                                        src={session.user.image}
                                        alt={session.user.name || "User"}
                                        className="w-8 h-8 grayscale"
                                    />
                                ) : (
                                    <div className="w-8 h-8 bg-border flex items-center justify-center">
                                        <User className="w-4 h-4 text-zinc-500" />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <p className="text-[10px] font-bold text-white truncate uppercase">
                                        {session.user?.name || "ENTITY_UNKNOWN"}
                                    </p>
                                    <p className="text-[8px] text-zinc-500 truncate lowercase">
                                        {session.user?.email}
                                    </p>
                                </div>
                            </div>

                            <div className="px-4 py-3 border-y border-zinc-800 bg-black/20">
                                <div className="flex items-center gap-2 text-[8px] font-bold text-accent uppercase tracking-widest">
                                    <Sparkle className="w-3 h-3" />
                                    <span>LOCAL_STORAGE: ENABLED</span>
                                </div>
                            </div>

                            <div className="p-1">
                                <button
                                    onClick={() => {
                                        setIsOpen(false);
                                        signOut();
                                    }}
                                    className="w-full flex items-center gap-3 px-3 py-3 text-[10px] font-bold uppercase hover:bg-red-500 hover:text-white transition-all group"
                                >
                                    <SignOut className="w-3 h-3 group-hover:animate-pulse" />
                                    TERMINATE_SESSION
                                </button>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
