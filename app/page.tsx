"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Shield, Brain, Lock, Lightning, FileText, Image, Video, ChatCenteredText, ArrowRight, Sparkle } from "@phosphor-icons/react";
import SparklesText from "@/components/ui/sparkles-text";
import Particles from "@/components/ui/particles";
import MagicCard from "@/components/ui/magic-card";
import BlurFade from "@/components/ui/blur-fade";
import BorderBeam from "@/components/ui/border-beam";
import Marquee from "@/components/ui/marquee";

const features = [
  {
    icon: Lock,
    title: "100% Local Processing",
    description: "All data stays on your device. Zero cloud uploads. Total privacy.",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    icon: Brain,
    title: "AI-Powered Understanding",
    description: "Semantic search understands context, not just keywords.",
    gradient: "from-violet-500 to-purple-500",
  },
  {
    icon: Lightning,
    title: "Instant Responses",
    description: "Lightning-fast retrieval with local vector embeddings.",
    gradient: "from-amber-500 to-orange-500",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description: "Your sensitive documents never leave your control.",
    gradient: "from-blue-500 to-cyan-500",
  },
];

const mediaTypes = [
  { icon: FileText, label: "PDFs", color: "text-red-400" },
  { icon: Image, label: "Images", color: "text-green-400" },
  { icon: Video, label: "Videos", color: "text-blue-400" },
  { icon: ChatCenteredText, label: "Chat", color: "text-purple-400" },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Particle Background */}
      <Particles
        className="fixed inset-0 z-0"
        quantity={80}
        color="#8b5cf6"
        staticity={30}
      />

      {/* Grid overlay */}
      <div className="fixed inset-0 z-0 bg-grid opacity-30" />

      {/* Gradient orbs */}
      <div className="fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-80 h-80 bg-purple-500/30 rounded-full blur-[100px] animate-pulse-glow" />
        <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-blue-500/30 rounded-full blur-[100px] animate-pulse-glow" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative z-10">
        {/* Hero Section */}
        <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20">
          <BlurFade delay={0.1}>
            <div className="flex items-center gap-2 mb-6 px-4 py-2 rounded-full glass">
              <Sparkle className="w-4 h-4 text-violet-400" />
              <span className="text-sm text-zinc-400">Local-First AI Document Intelligence</span>
            </div>
          </BlurFade>

          <BlurFade delay={0.2}>
            <h1 className="text-5xl md:text-7xl font-bold text-center mb-6 flex items-center justify-center gap-2">
              <span className="text-white">Aegis</span>
              <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">AI</span>
            </h1>
          </BlurFade>

          <BlurFade delay={0.3}>
            <p className="text-xl md:text-2xl text-zinc-400 text-center max-w-2xl mb-4">
              Your documents. Your device.
              <span className="text-violet-400 font-semibold"> Your AI.</span>
            </p>
          </BlurFade>

          <BlurFade delay={0.4}>
            <p className="text-zinc-500 text-center max-w-xl mb-10">
              Upload PDFs, images, and videos. Ask questions in natural language.
              Get intelligent answers—all without your data ever leaving your device.
            </p>
          </BlurFade>

          <BlurFade delay={0.5}>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link href="/chat">
                <motion.button
                  className="group relative px-8 py-4 bg-gradient-to-r from-violet-600 to-purple-600 rounded-xl font-semibold text-white overflow-hidden"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    Get Started
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                  <BorderBeam size={120} duration={10} colorFrom="#9333ea" colorTo="#4f46e5" />
                </motion.button>
              </Link>
              <a href="#about">
                <motion.button
                  className="px-8 py-4 rounded-xl font-semibold text-zinc-300 border border-zinc-700 hover:bg-zinc-800/50 transition-colors"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Learn More
                </motion.button>
              </a>
            </div>
          </BlurFade>

          {/* Media Type Pills */}
          <BlurFade delay={0.6}>
            <div className="flex gap-4 mt-16">
              {mediaTypes.map((media, i) => (
                <motion.div
                  key={media.label}
                  className="flex items-center gap-2 px-4 py-2 rounded-full glass"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 + i * 0.1 }}
                >
                  <media.icon className={`w-4 h-4 ${media.color}`} />
                  <span className="text-sm text-zinc-300">{media.label}</span>
                </motion.div>
              ))}
            </div>
          </BlurFade>
        </section>

        {/* About Section */}
        <section id="about" className="py-20 px-6">
          <div className="max-w-4xl mx-auto">
            <BlurFade>
              <h2 className="text-3xl md:text-4xl font-bold text-center mb-6">
                What is <span className="text-violet-400">Aegis AI</span>?
              </h2>
            </BlurFade>
            <BlurFade delay={0.1}>
              <div className="glass rounded-2xl p-8 md:p-10">
                <p className="text-lg text-zinc-300 leading-relaxed mb-6">
                  <span className="text-white font-semibold">Aegis AI</span> is a revolutionary local-first document intelligence platform that brings the power of AI to your sensitive documents—without ever sending your data to the cloud.
                </p>
                <p className="text-zinc-400 leading-relaxed mb-6">
                  Unlike traditional AI assistants that upload your files to remote servers, Aegis processes everything directly in your browser using cutting-edge vector embeddings and semantic search technology. This means your confidential contracts, medical records, financial statements, and private notes stay exactly where they belong—on your device.
                </p>
                <div className="grid md:grid-cols-3 gap-6 mt-8">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-violet-400 mb-2">100%</div>
                    <p className="text-sm text-zinc-500">Local Processing</p>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-emerald-400 mb-2">Zero</div>
                    <p className="text-sm text-zinc-500">Cloud Uploads</p>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-amber-400 mb-2">Instant</div>
                    <p className="text-sm text-zinc-500">AI Responses</p>
                  </div>
                </div>
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 px-6">
          <BlurFade>
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-4">
              Why Choose <span className="text-violet-400">Aegis</span>?
            </h2>
          </BlurFade>
          <BlurFade delay={0.1}>
            <p className="text-zinc-400 text-center max-w-xl mx-auto mb-12">
              Enterprise-grade AI capabilities with uncompromising privacy.
            </p>
          </BlurFade>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {features.map((feature, i) => (
              <BlurFade key={feature.title} delay={0.2 + i * 0.1}>
                <MagicCard className="p-6 h-full" gradientColor="#3b0764">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4`}>
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-zinc-400">{feature.description}</p>
                </MagicCard>
              </BlurFade>
            ))}
          </div>
        </section>



        {/* CTA Section */}
        <section className="py-20 px-6">
          <div className="max-w-2xl mx-auto text-center">
            <BlurFade>
              <div className="relative inline-block p-8 rounded-2xl glass mb-8">
                <div className="text-6xl mb-4">🛡️</div>
                <h2 className="text-3xl font-bold mb-4">Ready to Protect Your Data?</h2>
                <p className="text-zinc-400 mb-6">
                  Join thousands who trust Aegis AI with their most sensitive documents.
                </p>
                <Link href="/chat">
                  <motion.button
                    className="px-8 py-4 bg-gradient-to-r from-violet-600 to-purple-600 rounded-xl font-semibold text-white"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    Launch Aegis AI →
                  </motion.button>
                </Link>
                <BorderBeam size={300} duration={15} />
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-10 px-6 border-t border-zinc-800">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🛡️</span>
              <span className="font-semibold text-zinc-300">Aegis AI</span>
            </div>
            <p className="text-sm text-zinc-500">
              🔒 All processing happens locally. Zero data leaves your device.
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
