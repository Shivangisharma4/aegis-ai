"use client";

import { useEffect, useId, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SparklesTextProps {
    text: string;
    className?: string;
    sparklesCount?: number;
    colors?: {
        first: string;
        second: string;
    };
}

interface Sparkle {
    id: string;
    x: string;
    y: string;
    color: string;
    delay: number;
    scale: number;
    lifespan: number;
}

const SparklesText = ({
    text,
    className,
    sparklesCount = 10,
    colors = { first: "#9E7AFF", second: "#FE8BBB" },
}: SparklesTextProps) => {
    const [sparkles, setSparkles] = useState<Sparkle[]>([]);
    const uniqueId = useId();

    useEffect(() => {
        const generateSparkle = (): Sparkle => ({
            id: `${uniqueId}-${Math.random()}`,
            x: `${Math.random() * 100}%`,
            y: `${Math.random() * 100}%`,
            color: Math.random() > 0.5 ? colors.first : colors.second,
            delay: Math.random() * 2,
            scale: Math.random() * 1 + 0.3,
            lifespan: Math.random() * 10 + 5,
        });

        const initialSparkles = Array.from({ length: sparklesCount }, generateSparkle);
        setSparkles(initialSparkles);

        const interval = setInterval(() => {
            setSparkles((current) =>
                current.map((sparkle) =>
                    sparkle.lifespan <= 0 ? generateSparkle() : { ...sparkle, lifespan: sparkle.lifespan - 0.1 }
                )
            );
        }, 100);

        return () => clearInterval(interval);
    }, [colors.first, colors.second, sparklesCount, uniqueId]);

    return (
        <span
            className={cn(
                "relative inline-block bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 bg-clip-text text-transparent",
                className
            )}
        >
            {sparkles.map((sparkle) => (
                <motion.span
                    key={sparkle.id}
                    className="pointer-events-none absolute inline-block"
                    style={{
                        left: sparkle.x,
                        top: sparkle.y,
                        color: sparkle.color,
                    }}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{
                        opacity: [0, 1, 0],
                        scale: [0, sparkle.scale, 0],
                    }}
                    transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        delay: sparkle.delay,
                    }}
                >
                    ✦
                </motion.span>
            ))}
            <strong className="relative z-10 font-bold">{text}</strong>
        </span>
    );
};

export default SparklesText;
