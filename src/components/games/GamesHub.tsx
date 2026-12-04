"use client";

import type { ComponentType } from "react";
import { ExternalLink, Gamepad2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { ChessIcon, CrosscutIcon } from "./GameIcons";

interface GameCard {
  name: string;
  tag: string;
  description: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  accent: string;
  glow: string;
  iconBg: string;
}

const GAMES: GameCard[] = [
  {
    name: "Chess",
    tag: "Strategy",
    description:
      "The classic board. Read the position, set your trap, and take the king before they take yours.",
    href: "https://site-9026a518791f45bbb3fe07b01ec05260.freebuff.page/",
    icon: ChessIcon,
    accent: "text-amber-300",
    glow: "from-amber-400/25 via-orange-500/10 to-transparent",
    iconBg: "from-amber-400 to-orange-600",
  },
  {
    name: "Crosscut",
    tag: "Shooter",
    description:
      "Fast tactical firefights. Lock in, move with your squad, and cut straight through the opposition.",
    href: "https://template-preview-crosscut-eh12oe.freebuff.site/",
    icon: CrosscutIcon,
    accent: "text-rose-300",
    glow: "from-rose-500/25 via-red-500/10 to-transparent",
    iconBg: "from-rose-500 to-red-700",
  },
];

export function GamesHub() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[680px] items-center gap-3 px-4 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-secondary">
              Arcade
            </p>
            <h1 className="text-xl font-bold">Games</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[680px] p-6 pb-16">
        <p className="max-w-[46ch] text-sm leading-relaxed text-secondary">
          Take a break from the feed. Pick a game, bring your best, and settle it
          on the board — or in the crossfire.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {GAMES.map((game, index) => {
            const Icon = game.icon;

            return (
              <motion.a
                key={game.name}
                href={game.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Play ${game.name} (opens in a new tab)`}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: index * 0.08,
                  type: "spring",
                  stiffness: 220,
                  damping: 24,
                }}
                className="group relative overflow-hidden rounded-3xl border border-border bg-zinc-900 p-5 text-left transition-colors hover:bg-zinc-900/70"
              >
                <span
                  aria-hidden
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${game.glow} opacity-70 transition-opacity duration-300 group-hover:opacity-100`}
                />

                <span className="relative flex h-full flex-col">
                  <span
                    className={`flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${game.iconBg} shadow-lg shadow-black/30 ring-1 ring-white/10`}
                  >
                    <Icon className="h-10 w-10 text-white" />
                  </span>

                  <span
                    className={`mt-5 inline-flex w-fit items-center rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${game.accent}`}
                  >
                    {game.tag}
                  </span>

                  <span className="mt-3 text-2xl font-black tracking-tight">
                    {game.name}
                  </span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-secondary">
                    {game.description}
                  </span>

                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white">
                    Play now
                    <ExternalLink className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </span>
              </motion.a>
            );
          })}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-secondary">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          More games are on the way.
        </p>
      </div>
    </>
  );
}
