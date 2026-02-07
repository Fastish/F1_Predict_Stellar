import { ArrowRight, Zap, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden py-16 md:py-24">
      <div className="hero-animation absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-br from-black/70 via-black/50 to-purple-950/40" />

      <div className="relative z-10 mx-auto max-w-7xl px-4">
        <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-3 py-1.5 backdrop-blur-sm">
              <Zap className="h-4 w-4 text-purple-300" />
              <span className="text-sm font-medium text-purple-200">ZK-Verified Prediction Markets on Stellar</span>
            </div>

            <h1 className="mb-4 text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl" data-testid="text-hero-title">
              Predict Anything.{" "}
              <span className="bg-gradient-to-r from-purple-400 to-violet-300 bg-clip-text text-transparent">Prove Everything.</span>
            </h1>

            <p className="mb-6 text-lg text-white/80 md:text-xl">
              Create prediction markets on crypto, sports, world events, and more.
              Outcomes verified by zero-knowledge proofs. Winners take the pot.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="/props">
                <Button size="lg" data-testid="button-explore-markets">
                  Explore Markets
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/docs">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/30 bg-white/10 text-white backdrop-blur-sm"
                  data-testid="button-learn-more"
                >
                  <Shield className="mr-2 h-4 w-4" />
                  How It Works
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
