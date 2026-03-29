"use client";

import { useState, useCallback } from "react";
import {
    createSession,
    getUserSessions,
    deleteSession,
    updateLastSession,
    getUserSettings,
    type ChatSession,
} from "@/lib/storage";

export function useChatSessions(userId: string) {
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);

    const loadSessions = useCallback(async (): Promise<ChatSession[]> => {
        if (!userId) return [];
        try {
            const userSessions = await getUserSessions(userId);
            setSessions(userSessions);
            return userSessions;
        } catch (error) {
            console.error("Error loading sessions:", error);
            return [];
        }
    }, [userId]);

    const initSessions = useCallback(async () => {
        if (!userId) return;

        setIsLoadingData(true);
        try {
            const settings = await getUserSettings(userId);
            const userSessions = await loadSessions() || [];

            let targetSessionId = settings?.lastSessionId;

            if (!userSessions || userSessions.length === 0) {
                const newSession = await createSession(userId);
                setSessions([newSession]);
                targetSessionId = newSession.id;
            } else if (!targetSessionId || !userSessions.find(s => s.id === targetSessionId)) {
                targetSessionId = userSessions[0].id;
            }

            setCurrentSessionId(targetSessionId!);

            if (targetSessionId && targetSessionId !== settings?.lastSessionId) {
                await updateLastSession(userId, targetSessionId);
            }
        } catch (error) {
            console.error("Error initializing sessions:", error);
        } finally {
            setIsLoadingData(false);
        }
    }, [userId, loadSessions]);

    const handleCreateSession = useCallback(async () => {
        if (!userId) return;
        setIsLoadingData(true);
        try {
            const newSession = await createSession(userId);
            setSessions(prev => [newSession, ...prev]);
            setCurrentSessionId(newSession.id);
            await updateLastSession(userId, newSession.id);
        } catch (error) {
            console.error("Error creating session:", error);
        } finally {
            setIsLoadingData(false);
        }
    }, [userId]);

    const switchSession = useCallback(async (sessionId: string) => {
        if (sessionId === currentSessionId) return;
        setCurrentSessionId(sessionId);
        await updateLastSession(userId, sessionId);
    }, [currentSessionId, userId]);

    const handleDeleteSession = useCallback(async (sessionId: string) => {
        if (!confirm("TERMINATE THIS SESSION? ALL DATA WILL BE WIPED.")) return;

        try {
            await deleteSession(sessionId);
            const remaining = sessions.filter(s => s.id !== sessionId);
            setSessions(remaining);

            if (currentSessionId === sessionId) {
                if (remaining.length > 0) {
                    setCurrentSessionId(remaining[0].id);
                    await updateLastSession(userId, remaining[0].id);
                } else {
                    handleCreateSession();
                }
            }
        } catch (error) {
            console.error("Error deleting session:", error);
        }
    }, [sessions, currentSessionId, userId, handleCreateSession]);

    return {
        sessions,
        currentSessionId,
        isLoadingData,
        setIsLoadingData,
        loadSessions,
        initSessions,
        handleCreateSession,
        switchSession,
        handleDeleteSession,
    };
}
