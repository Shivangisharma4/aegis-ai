"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface BlurFadeProps {
    children: React.ReactNode;
    className?: string;
    delay?: number;
    inView?: boolean;
    direction?: "up" | "down" | "left" | "right";
}

const BlurFade = ({
    children,
    className,
    delay = 0,
    inView = true,
    direction = "up",
}: BlurFadeProps) => {
    const directions = {
        up: { y: 24, x: 0 },
        down: { y: -24, x: 0 },
        left: { y: 0, x: 24 },
        right: { y: 0, x: -24 },
    };

    return (
        <motion.div
            initial={{
                opacity: 0,
                filter: "blur(10px)",
                ...directions[direction],
            }}
            animate={
                inView
                    ? {
                        opacity: 1,
                        filter: "blur(0px)",
                        y: 0,
                        x: 0,
                    }
                    : {}
            }
            transition={{
                duration: 0.6,
                delay,
                ease: [0.21, 0.47, 0.32, 0.98],
            }}
            className={cn(className)}
        >
            {children}
        </motion.div>
    );
};

export default BlurFade;
