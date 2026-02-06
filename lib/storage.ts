"use client";

/**
 * IndexedDB Storage Layer for Aegis AI
 * Stores documents, chat history, and settings per user
 */

import { openDB, DBSchema, IDBPDatabase } from "idb";

// Database schema
interface AegisDB extends DBSchema {
    sessions: {
        key: string;
        value: {
            id: string;
            userId: string;
            title: string;
            createdAt: Date;
            updatedAt: Date;
        };
        indexes: { "by-user": string; "by-date": Date };
    };
    documents: {
        key: string;
        value: {
            id: string;
            userId: string;
            sessionId: string;
            name: string;
            type: "pdf" | "image" | "video";
            size: number;
            content: string[]; // Extracted text chunks
            data?: Uint8Array; // Original binary data
            uploadedAt: Date;
        };
        indexes: { "by-user": string; "by-session": string };
    };
    messages: {
        key: string;
        value: {
            id: string;
            userId: string;
            sessionId: string;
            role: "user" | "assistant";
            content: string;
            sources?: { text: string; page: number; score: number }[];
            createdAt: Date;
        };
        indexes: { "by-user": string; "by-session": string; "by-date": Date };
    };
    settings: {
        key: string;
        value: {
            userId: string;
            aiModelLoaded: boolean;
            theme: "dark" | "light";
            lastSessionId?: string;
            lastLoginAt: Date;
        };
    };
}

const DB_NAME = "aegis-ai-db";
const DB_VERSION = 3;

let db: IDBPDatabase<AegisDB> | null = null;

/**
 * Initialize the database
 */
export async function initDB(): Promise<IDBPDatabase<AegisDB>> {
    if (db) return db;

    db = await openDB<AegisDB>(DB_NAME, DB_VERSION, {
        upgrade(database, oldVersion, newVersion, transaction) {
            // Sessions store
            if (!database.objectStoreNames.contains("sessions")) {
                const sessionStore = database.createObjectStore("sessions", { keyPath: "id" });
                sessionStore.createIndex("by-user", "userId");
                sessionStore.createIndex("by-date", "createdAt");
            }

            // Documents store
            if (!database.objectStoreNames.contains("documents")) {
                const docStore = database.createObjectStore("documents", { keyPath: "id" });
                docStore.createIndex("by-user", "userId");
                docStore.createIndex("by-session", "sessionId");
            } else {
                const docStore = transaction.objectStore("documents");
                if (!docStore.indexNames.contains("by-session")) {
                    docStore.createIndex("by-session", "sessionId");
                }
            }

            // Messages store
            if (!database.objectStoreNames.contains("messages")) {
                const msgStore = database.createObjectStore("messages", { keyPath: "id" });
                msgStore.createIndex("by-user", "userId");
                msgStore.createIndex("by-session", "sessionId");
                msgStore.createIndex("by-date", "createdAt");
            } else {
                const msgStore = transaction.objectStore("messages");
                if (!msgStore.indexNames.contains("by-session")) {
                    msgStore.createIndex("by-session", "sessionId");
                }
            }

            // Settings store
            if (!database.objectStoreNames.contains("settings")) {
                database.createObjectStore("settings", { keyPath: "userId" });
            }
        },
    });
    return db;
}

// ============= SESSIONS =============

export interface ChatSession {
    id: string;
    userId: string;
    title: string;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Create a new session
 */
export async function createSession(userId: string, title: string = "New Chat"): Promise<ChatSession> {
    const database = await initDB();
    const id = `session_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const now = new Date();

    const session = {
        id,
        userId,
        title,
        createdAt: now,
        updatedAt: now,
    };

    await database.put("sessions", session);
    return session;
}

/**
 * Get all sessions for a user
 */
export async function getUserSessions(userId: string): Promise<ChatSession[]> {
    const database = await initDB();
    const sessions = await database.getAllFromIndex("sessions", "by-user", userId);
    return sessions.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

/**
 * Update session title
 */
export async function updateSessionTitle(sessionId: string, title: string): Promise<void> {
    const database = await initDB();
    const session = await database.get("sessions", sessionId);
    if (session) {
        await database.put("sessions", {
            ...session,
            title,
            updatedAt: new Date(),
        });
    }
}

/**
 * Delete a session and all associated data
 */
export async function deleteSession(sessionId: string): Promise<void> {
    const database = await initDB();

    // Delete documents
    const docTx = database.transaction("documents", "readwrite");
    const docs = await docTx.store.index("by-session").getAllKeys(sessionId);
    for (const key of docs) {
        await docTx.store.delete(key);
    }
    await docTx.done;

    // Delete messages
    const msgTx = database.transaction("messages", "readwrite");
    const msgs = await msgTx.store.index("by-session").getAllKeys(sessionId);
    for (const key of msgs) {
        await msgTx.store.delete(key);
    }
    await msgTx.done;

    // Delete session itself
    await database.delete("sessions", sessionId);
}

// ============= DOCUMENTS =============

export interface SavedDocument {
    id: string;
    userId: string;
    sessionId: string;
    name: string;
    type: "pdf" | "image" | "video";
    size: number;
    content: string[];
    data?: Uint8Array;
    uploadedAt: Date;
}

/**
 * Save a document for a user
 */
export async function saveDocument(doc: Omit<SavedDocument, "id" | "uploadedAt">): Promise<string> {
    const database = await initDB();
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    await database.put("documents", {
        ...doc,
        id,
        uploadedAt: new Date(),
    });

    // Update session timestamp
    await updateSessionTitle(doc.sessionId, (await database.get("sessions", doc.sessionId))?.title || "New Chat");

    return id;
}

/**
 * Get all documents for a user
 */
export async function getUserDocuments(userId: string): Promise<SavedDocument[]> {
    const database = await initDB();
    const docs = await database.getAllFromIndex("documents", "by-user", userId);
    return docs.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
}

/**
 * Get documents for a specific session
 */
export async function getSessionDocuments(sessionId: string): Promise<SavedDocument[]> {
    const database = await initDB();
    const docs = await database.getAllFromIndex("documents", "by-session", sessionId);
    return docs.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
}

/**
 * Delete a document
 */
export async function deleteDocument(id: string): Promise<void> {
    const database = await initDB();
    await database.delete("documents", id);
}

/**
 * Clear all documents for a user
 */
export async function clearUserDocuments(userId: string): Promise<void> {
    const database = await initDB();
    const docs = await database.getAllFromIndex("documents", "by-user", userId);
    const tx = database.transaction("documents", "readwrite");
    for (const doc of docs) {
        await tx.store.delete(doc.id);
    }
    await tx.done;
}

// ============= MESSAGES =============

export interface SavedMessage {
    id: string;
    userId: string;
    sessionId: string;
    role: "user" | "assistant";
    content: string;
    sources?: { text: string; page: number; score: number }[];
    createdAt: Date;
}

/**
 * Save a message for a user
 */
export async function saveMessage(msg: Omit<SavedMessage, "createdAt">): Promise<void> {
    const database = await initDB();
    await database.put("messages", {
        ...msg,
        createdAt: new Date(),
    });

    // Update session title if it's the first user message
    const session = await database.get("sessions", msg.sessionId);
    if (session && session.title === "New Chat" && msg.role === "user") {
        const title = msg.content.slice(0, 30).trim() + (msg.content.length > 30 ? "..." : "");
        await updateSessionTitle(msg.sessionId, title);
    } else {
        await updateSessionTitle(msg.sessionId, session?.title || "New Chat");
    }
}

/**
 * Get chat history for a session
 */
export async function getSessionMessages(sessionId: string, limit = 100): Promise<SavedMessage[]> {
    const database = await initDB();
    const messages = await database.getAllFromIndex("messages", "by-session", sessionId);
    return messages
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(-limit);
}

/**
 * Get chat history for a user (deprecated - use getSessionMessages)
 */
export async function getUserMessages(userId: string, limit = 50): Promise<SavedMessage[]> {
    const database = await initDB();
    const messages = await database.getAllFromIndex("messages", "by-user", userId);
    return messages
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(-limit);
}

/**
 * Clear chat history for a user
 */
export async function clearUserMessages(userId: string): Promise<void> {
    const database = await initDB();
    const messages = await database.getAllFromIndex("messages", "by-user", userId);
    const tx = database.transaction("messages", "readwrite");
    for (const msg of messages) {
        await tx.store.delete(msg.id);
    }
    await tx.done;
}

// ============= SETTINGS =============

export interface UserSettings {
    userId: string;
    aiModelLoaded: boolean;
    theme: "dark" | "light";
    lastSessionId?: string;
    lastLoginAt: Date;
}

/**
 * Get user settings
 */
export async function getUserSettings(userId: string): Promise<UserSettings | undefined> {
    const database = await initDB();
    return database.get("settings", userId);
}

/**
 * Save user settings
 */
export async function saveUserSettings(settings: UserSettings): Promise<void> {
    const database = await initDB();
    await database.put("settings", settings);
}

/**
 * Update last session ID
 */
export async function updateLastSession(userId: string, sessionId: string): Promise<void> {
    const database = await initDB();
    const existing = await database.get("settings", userId);
    await database.put("settings", {
        userId,
        aiModelLoaded: existing?.aiModelLoaded ?? false,
        theme: existing?.theme ?? "dark",
        lastSessionId: sessionId,
        lastLoginAt: existing?.lastLoginAt ?? new Date(),
    });
}

/**
 * Update last login time
 */
export async function updateLastLogin(userId: string): Promise<void> {
    const database = await initDB();
    const existing = await database.get("settings", userId);

    await database.put("settings", {
        userId,
        aiModelLoaded: existing?.aiModelLoaded ?? false,
        theme: existing?.theme ?? "dark",
        lastSessionId: existing?.lastSessionId,
        lastLoginAt: new Date(),
    });
}
