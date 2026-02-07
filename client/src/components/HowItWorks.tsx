import { DollarSign, TrendingUp, Trophy, Shield, Zap, Users, PlusCircle, FileCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const steps = [
  {
    icon: PlusCircle,
    title: "Create or Browse Markets",
    description:
      "Anyone can create a binary prediction market on any topic - F1 races, crypto prices, sports outcomes, world events. Or browse existing markets and find one you have conviction on.",
  },
  {
    icon: DollarSign,
    title: "Take a Position",
    description:
      "Stake USDC on the outcome you believe in. Prices adjust dynamically as more people take positions. F1 championship pools use LMSR pricing; prop markets use community-weighted odds.",
  },
  {
    icon: Shield,
    title: "ZK Proof Resolution",
    description:
      "When an outcome is known, anyone can submit a zero-knowledge proof to resolve the market. No single authority decides - cryptographic verification ensures trustless, tamper-proof outcomes.",
  },
  {
    icon: Trophy,
    title: "Winners Take the Pot",
    description:
      "Once verified, payouts are automatically distributed. Winners receive their proportional share of the total pot, sent directly to their Stellar wallets. No intermediaries.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t bg-card/50 py-12">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5">
            <Zap className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">How Prophecy Works</span>
          </div>
          <h2 className="text-2xl font-bold md:text-3xl" data-testid="text-how-it-works-title">Prediction Markets, Reimagined</h2>
          <p className="mx-auto mt-2 max-w-2xl text-muted-foreground">
            Prophecy combines the power of prediction markets with zero-knowledge proofs on Stellar for trustless, decentralized outcome verification.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <Card key={step.title} className="relative">
              <div className="absolute -top-3 left-4">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {index + 1}
                </span>
              </div>
              <CardContent className="pt-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <step.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-bold" data-testid={`text-step-title-${index}`}>{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link href="/docs">
            <Button variant="outline" data-testid="button-read-docs">
              <FileCheck className="mr-2 h-4 w-4" />
              Read Full Documentation
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
