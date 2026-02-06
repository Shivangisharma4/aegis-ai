"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, MagnifyingGlassPlus, MagnifyingGlassMinus, CaretLeft, CaretRight, ChatCenteredText, Copy, CircleNotch, FileText, Layout, Warning } from "@phosphor-icons/react";
import { initPdfJs } from "@/lib/pdf-parser";

interface PDFViewerProps {
    file: File | null;
    onClose: () => void;
    onSelectText: (text: string) => void;
}

export default function PDFViewer({ file, onClose, onSelectText }: PDFViewerProps) {
    const [numPages, setNumPages] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [scale, setScale] = useState(1.5);
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [selectedText, setSelectedText] = useState("");
    const [isRendering, setIsRendering] = useState(false);
    const [toolbarPos, setToolbarPos] = useState<{ x: number, y: number } | null>(null);
    const [loadingError, setLoadingError] = useState<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const textLayerRef = useRef<HTMLDivElement>(null);
    const renderTaskRef = useRef<any>(null);
    const pdfDocRef = useRef<any>(null);
    const blobUrlRef = useRef<string | null>(null);

    useEffect(() => {
        // Cleanup previous blob URL
        if (blobUrlRef.current) {
            URL.revokeObjectURL(blobUrlRef.current);
            blobUrlRef.current = null;
        }
        setPdfUrl(null);
        setLoadingError(null);

        if (file) {
            console.log("PDFViewer: Loading file", file.name, "Size:", file.size);

            // Create new blob URL
            const url = URL.createObjectURL(file);
            blobUrlRef.current = url;
            setPdfUrl(url);

            const loadPdf = async () => {
                try {
                    console.log("PDFViewer: Initializing PDF.js...");
                    const pdfjs = await initPdfJs();

                    console.log("PDFViewer: Loading PDF from blob URL:", url.substring(0, 50) + "...");
                    const loadingTask = pdfjs.getDocument(url as any);
                    const pdf = await loadingTask.promise;

                    console.log("PDFViewer: PDF loaded, pages:", pdf.numPages);
                    pdfDocRef.current = pdf;
                    setNumPages(pdf.numPages);
                    setLoadingError(null);
                    renderPage(1);
                } catch (error: any) {
                    console.error("PDFViewer: Error loading PDF:", error);
                    setLoadingError(error.message || "Failed to load PDF");
                }
            };

            loadPdf();

            return () => {
                if (blobUrlRef.current) {
                    URL.revokeObjectURL(blobUrlRef.current);
                    blobUrlRef.current = null;
                }
                if (pdfDocRef.current) {
                    pdfDocRef.current.destroy();
                    pdfDocRef.current = null;
                }
            };
        }
    }, [file]);

    const renderPage = async (pageNum: number) => {
        if (!pdfDocRef.current || !canvasRef.current || !textLayerRef.current) return;
        setIsRendering(true);

        try {
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
            }

            const page = await pdfDocRef.current.getPage(pageNum);
            const viewport = page.getViewport({ scale });

            const canvas = canvasRef.current;
            const context = canvas.getContext("2d");
            if (!context) return;
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            const renderContext = {
                canvasContext: context,
                viewport: viewport,
            };

            const renderTask = page.render(renderContext);
            renderTaskRef.current = renderTask;
            await renderTask.promise;

            // Render text layer
            const textLayerDiv = textLayerRef.current;
            textLayerDiv.innerHTML = "";
            textLayerDiv.style.width = `${viewport.width}px`;
            textLayerDiv.style.height = `${viewport.height}px`;

            const textContentSource = await page.getTextContent();
            const pdfjs = await initPdfJs();

            const textLayer = new pdfjs.TextLayer({
                textContentSource,
                container: textLayerDiv,
                viewport: viewport,
            });

            await textLayer.render();
            setIsRendering(false);
        } catch (error: any) {
            if (error.name !== "RenderingCancelledException") {
                console.error("PDFViewer: Error rendering page:", error);
                setIsRendering(false);
            }
        }
    };

    useEffect(() => {
        if (pdfDocRef.current) {
            renderPage(currentPage);
        }
    }, [currentPage, scale]);

    const handleTextSelection = () => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();
        if (text && text.length > 0) {
            setSelectedText(text);
            const range = selection?.getRangeAt(0);
            const rect = range?.getBoundingClientRect();
            if (rect) {
                setToolbarPos({
                    x: Math.min(window.innerWidth - 220, rect.left + rect.width / 2 - 100),
                    y: rect.top - 110 > 0 ? rect.top - 110 : rect.bottom + 10
                });
            }
        } else {
            setSelectedText("");
            setToolbarPos(null);
        }
    };

    if (!file) return null;

    return (
        <div className="flex flex-col h-full bg-[#050505] text-white overflow-hidden technical-border selection:bg-accent/30">
            {/* Toolbar */}
            <div className="h-14 border-b border-border bg-card/80 backdrop-blur-md flex items-center justify-between px-6 z-30">
                <div className="flex items-center gap-6 overflow-hidden">
                    <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-accent" />
                        <span className="text-[10px] font-bold uppercase tracking-widest truncate max-w-[200px]">{file.name}</span>
                    </div>
                    <div className="hidden sm:block h-4 w-[1px] bg-border" />
                    {numPages > 0 && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                                disabled={currentPage <= 1}
                                className="p-1.5 hover:bg-accent hover:text-accent-foreground disabled:opacity-20 transition-all border border-transparent hover:border-accent"
                            >
                                <CaretLeft className="w-4 h-4" />
                            </button>
                            <span className="text-[10px] font-mono tabular-nums min-w-[80px] text-center">
                                PAGE_{currentPage.toString().padStart(3, '0')}/{numPages.toString().padStart(3, '0')}
                            </span>
                            <button
                                onClick={() => setCurrentPage(Math.min(numPages, currentPage + 1))}
                                disabled={currentPage >= numPages}
                                className="p-1.5 hover:bg-accent hover:text-accent-foreground disabled:opacity-20 transition-all border border-transparent hover:border-accent"
                            >
                                <CaretRight className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    <div className="hidden sm:flex items-center gap-1 border border-border p-0.5">
                        <button
                            onClick={() => setScale(Math.max(0.5, scale - 0.25))}
                            className="p-1.5 hover:bg-white/10 transition-colors"
                        >
                            <MagnifyingGlassMinus className="w-4 h-4" />
                        </button>
                        <span className="text-[9px] font-bold w-10 text-center">{(scale * 100).toFixed(0)}%</span>
                        <button
                            onClick={() => setScale(Math.min(3, scale + 0.25))}
                            className="p-1.5 hover:bg-white/10 transition-colors"
                        >
                            <MagnifyingGlassPlus className="w-4 h-4" />
                        </button>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-red-500 hover:text-white transition-all text-zinc-500"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="hazard-stripe h-0.5 w-full" />

            <div className="flex-1 flex overflow-hidden relative">
                {/* Error State */}
                {loadingError && (
                    <div className="flex-1 flex items-center justify-center p-8">
                        <div className="text-center">
                            <Warning className="w-12 h-12 text-red-500 mx-auto mb-4" />
                            <h3 className="text-lg font-bold mb-2">PDF_LOAD_FAILED</h3>
                            <p className="text-sm opacity-60 mb-4">{loadingError}</p>
                            <p className="text-xs opacity-40">The PDF file may be corrupted or password-protected.</p>
                        </div>
                    </div>
                )}

                {/* Loading State */}
                {!loadingError && numPages === 0 && (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <CircleNotch className="w-8 h-8 animate-spin text-accent mx-auto mb-4" />
                            <p className="text-[10px] font-bold uppercase tracking-widest opacity-50">INITIALIZING_PDF_RENDERER</p>
                        </div>
                    </div>
                )}

                {/* PDF Viewer */}
                {!loadingError && numPages > 0 && (
                    <>
                        {/* Thumbnails Sidebar */}
                        <div className="w-48 border-r border-border bg-black/40 p-4 overflow-y-auto custom-scrollbar hidden md:block z-20">
                            <div className="text-[8px] font-bold uppercase tracking-[0.2em] opacity-30 mb-4 flex items-center gap-2">
                                <Layout className="w-3 h-3" />
                                PAGE_INDEX
                            </div>
                            <div className="space-y-4">
                                {Array.from({ length: numPages }).map((_, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setCurrentPage(i + 1)}
                                        className={`w-full aspect-[1/1.4] border transition-all relative group ${currentPage === i + 1
                                            ? "border-accent shadow-[0_0_10px_rgba(255,237,0,0.1)]"
                                            : "border-border hover:border-zinc-700 bg-white/5"
                                            }`}
                                    >
                                        <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono opacity-20 group-hover:opacity-100 transition-opacity">
                                            {(i + 1).toString().padStart(3, '0')}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Main Viewport */}
                        <div
                            className="flex-1 overflow-auto relative blueprint-grid p-8 flex justify-center custom-scrollbar z-10"
                            onMouseUp={handleTextSelection}
                        >
                            <div className="relative shadow-[0_20px_50px_rgba(0,0,0,0.5)] bg-white h-fit">
                                {isRendering && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px] z-50">
                                        <CircleNotch className="w-8 h-8 animate-spin text-accent" />
                                    </div>
                                )}
                                <canvas ref={canvasRef} className="block" />
                                <div ref={textLayerRef} className="textLayer" />

                                {/* Text Selection Toolbar */}
                                <AnimatePresence>
                                    {selectedText && toolbarPos && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 5, scale: 0.95 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            className="fixed z-[100] bg-[#0A0A0A] border border-accent shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col min-w-[220px]"
                                            style={{
                                                top: `${toolbarPos.y}px`,
                                                left: `${toolbarPos.x}px`,
                                            }}
                                        >
                                            <div className="hazard-stripe h-1 w-full" />
                                            <div className="p-3 bg-accent text-accent-foreground flex items-center justify-between">
                                                <span className="text-[10px] font-bold uppercase tracking-widest">DATA_CAPTURE</span>
                                                <button onClick={() => setSelectedText("")} className="hover:opacity-70">
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </div>
                                            <div className="p-1 space-y-1">
                                                <button
                                                    onClick={() => onSelectText(selectedText)}
                                                    className="w-full flex items-center gap-3 px-3 py-2.5 text-[10px] font-bold uppercase hover:bg-accent/10 transition-colors"
                                                >
                                                    <ChatCenteredText className="w-3.5 h-3.5 text-accent" />
                                                    CROSS_EXAMINE_AI
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(selectedText);
                                                        setSelectedText("");
                                                    }}
                                                    className="w-full flex items-center gap-3 px-3 py-2.5 text-[10px] font-bold uppercase hover:bg-accent/10 transition-colors"
                                                >
                                                    <Copy className="w-3.5 h-3.5 text-accent" />
                                                    SYNC_TO_CLIPBOARD
                                                </button>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </>
                )}
            </div>

            <style>{`
                .textLayer {
                    position: absolute;
                    left: 0;
                    top: 0;
                    right: 0;
                    bottom: 0;
                    overflow: hidden;
                    opacity: 0.3;
                    line-height: 1;
                    color: transparent;
                    pointer-events: auto;
                }
                .textLayer span {
                    color: transparent;
                    position: absolute;
                    white-space: pre;
                    cursor: text;
                    transform-origin: 0% 0%;
                }
            `}</style>
        </div>
    );
}
