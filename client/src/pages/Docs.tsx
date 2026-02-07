import { type ReactNode } from "react";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Zap,
  Shield,
  DollarSign,
  Users,
  TrendingUp,
  PlusCircle,
  Wallet,
  ArrowRight,
  FileCheck,
  Lock,
  Globe,
  CheckCircle,
  AlertTriangle,
  BookOpen,
} from "lucide-react";

function SectionCard({ title, icon: Icon, children }: { title: string; icon: any; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-xl" data-testid={`text-docs-section-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="prose prose-sm max-w-none dark:prose-invert">
        {children}
      </CardContent>
    </Card>
  );
}

export default function Docs() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="relative overflow-hidden py-12 md:py-16">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
        <div className="relative z-10 mx-auto max-w-4xl px-4">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5 backdrop-blur-sm">
            <BookOpen className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Documentation</span>
          </div>
          <h1 className="mb-3 text-3xl font-bold tracking-tight md:text-4xl" data-testid="text-docs-title">
            How to Use Prophecy Markets
          </h1>
          <p className="text-lg text-muted-foreground">
            Everything you need to know about creating markets, placing bets, and resolving outcomes with ZK proofs on Stellar.
          </p>
        </div>
      </section>

      <section className="py-8">
        <div className="mx-auto max-w-4xl px-4">
          <div className="flex flex-col gap-6">

            <SectionCard title="What is Prophecy?" icon={Globe}>
              <p className="text-muted-foreground">
                Prophecy Markets is a decentralized prediction market platform built on the Stellar blockchain. It lets anyone create binary prediction markets on any topic - from F1 race outcomes to crypto prices, sports results, world events, and more.
              </p>
              <p className="text-muted-foreground mt-3">
                What makes Prophecy unique is its use of <span className="font-semibold text-foreground">zero-knowledge proofs</span> for market resolution. Instead of relying on a single oracle or admin, community members submit cryptographic proofs to verify outcomes. This creates a trustless, decentralized system where no single party controls the truth.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-md border p-3">
                  <Shield className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground text-sm">ZK-Verified Outcomes</p>
                    <p className="text-xs text-muted-foreground">Cryptographic proofs ensure tamper-proof resolution</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-md border p-3">
                  <DollarSign className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground text-sm">USDC on Stellar</p>
                    <p className="text-xs text-muted-foreground">Trade using USDC stablecoins on the Stellar network</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-md border p-3">
                  <Users className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground text-sm">Community-Driven</p>
                    <p className="text-xs text-muted-foreground">Anyone can create markets and verify outcomes</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-md border p-3">
                  <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground text-sm">Dynamic Pricing</p>
                    <p className="text-xs text-muted-foreground">LMSR and stake-weighted odds for fair pricing</p>
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Two Types of Markets" icon={TrendingUp}>
              <div className="flex flex-col gap-4">
                <div className="rounded-md border p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline">Championship Pools</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Pre-built markets for F1 2026 Team and Driver Championships using <span className="font-semibold text-foreground">LMSR (Logarithmic Market Scoring Rule)</span> pricing. Prices automatically adjust based on demand across all 11 teams or 22 drivers. The winning outcome pays $1 per share at season end.
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    These are found on the home page and use automated market making for deep liquidity.
                  </p>
                </div>
                <div className="rounded-md border p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline">Prop Markets</Badge>
                    <Badge variant="default" className="text-xs">New</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    User-created binary prediction markets (Yes/No) on any topic. Community members stake on outcomes and submit ZK proofs to resolve. Winners split the total pot proportional to their stake.
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Navigate to <span className="font-semibold text-foreground">Prop Markets</span> in the header to browse or create one.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Getting Started" icon={ArrowRight}>
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span>
                  <div>
                    <p className="font-semibold text-foreground">Visit the Platform</p>
                    <p className="text-sm text-muted-foreground">A guest account is automatically created for you with demo credits so you can try everything immediately. No sign-up needed.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">2</span>
                  <div>
                    <p className="font-semibold text-foreground">Connect Your Stellar Wallet (Optional)</p>
                    <p className="text-sm text-muted-foreground">For real USDC transactions on testnet, connect a Stellar wallet (Freighter, xBull, Albedo, Lobstr, etc.) using the "Connect Wallet" button. This enables depositing and withdrawing USDC.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">3</span>
                  <div>
                    <p className="font-semibold text-foreground">Browse or Create Markets</p>
                    <p className="text-sm text-muted-foreground">Explore F1 championship pools on the home page, or head to Prop Markets to browse community-created predictions or create your own.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">4</span>
                  <div>
                    <p className="font-semibold text-foreground">Take a Position</p>
                    <p className="text-sm text-muted-foreground">Click on any market and stake on the outcome you believe in. Your stake goes into the pool and your potential payout depends on the total stakes and odds.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">5</span>
                  <div>
                    <p className="font-semibold text-foreground">Track Your Positions</p>
                    <p className="text-sm text-muted-foreground">Visit the Positions page to see all your active bets, historical trades, and portfolio performance across all markets.</p>
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Creating a Prop Market" icon={PlusCircle}>
              <p className="text-muted-foreground">Anyone can create a prediction market. Here's how:</p>
              <ol className="mt-3 flex flex-col gap-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>Navigate to <span className="font-semibold text-foreground">Prop Markets</span> and click <span className="font-semibold text-foreground">Create Market</span></span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>Write a clear, binary question (e.g. "Will Bitcoin exceed $100k by March 2026?")</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>Label the two outcomes (e.g. "Above $100k" / "Below $100k")</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>Choose a category (F1, Sports, Crypto, Politics, General)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>Set the minimum stake amount and submit</span>
                </li>
              </ol>
              <p className="mt-3 text-sm text-muted-foreground">Your market is immediately live and open for others to take positions on.</p>
            </SectionCard>

            <SectionCard title="ZK Proof Resolution" icon={Shield}>
              <p className="text-muted-foreground">
                This is the core innovation of Prophecy. When an event's outcome is known, the market needs to be resolved. Rather than trusting an admin or oracle, we use zero-knowledge proofs:
              </p>
              <div className="mt-4 flex flex-col gap-3">
                <div className="rounded-md bg-muted/50 border p-4">
                  <p className="font-semibold text-foreground text-sm mb-2">What is a ZK Proof?</p>
                  <p className="text-xs text-muted-foreground">
                    A zero-knowledge proof lets someone prove a statement is true without revealing how they know it. In our case, a resolver proves "I know the outcome of this event" without needing to trust their word alone - the math verifies itself.
                  </p>
                </div>
                <div className="rounded-md bg-muted/50 border p-4">
                  <p className="font-semibold text-foreground text-sm mb-2">How Resolution Works</p>
                  <ol className="text-xs text-muted-foreground flex flex-col gap-2">
                    <li>1. Anyone visits an open market and clicks "Submit Resolution Proof"</li>
                    <li>2. They select the claimed outcome (which side won)</li>
                    <li>3. They choose a proof system (Noir UltraHonk or RISC Zero)</li>
                    <li>4. They paste their generated ZK proof data</li>
                    <li>5. The proof is verified (on-chain in production, auto-verified in demo)</li>
                    <li>6. If valid, the market is resolved and payouts distribute automatically</li>
                  </ol>
                </div>
                <div className="rounded-md bg-muted/50 border p-4">
                  <p className="font-semibold text-foreground text-sm mb-2">Supported Proof Systems</p>
                  <div className="flex gap-2 flex-wrap">
                    <Badge variant="outline">Noir (UltraHonk)</Badge>
                    <Badge variant="outline">RISC Zero</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    In production, proofs are verified on-chain using Stellar Protocol 25 cryptographic primitives (BN254 curves, Poseidon hashing) via a Soroban verifier contract.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-start gap-3 rounded-md border border-yellow-500/30 bg-yellow-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-yellow-500" />
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Hackathon Demo Mode:</span> For the Stellar ZK Gaming hackathon, submitting any non-empty proof data will auto-verify the outcome and trigger payouts. Production deployment would require on-chain verification via the Soroban verifier contract.
                </p>
              </div>
            </SectionCard>

            <SectionCard title="Payouts & Economics" icon={DollarSign}>
              <div className="flex flex-col gap-3 text-sm text-muted-foreground">
                <p><span className="font-semibold text-foreground">Championship Pools (LMSR):</span> Prices are set by the Logarithmic Market Scoring Rule. Each outcome's price = its probability of winning. The winning outcome pays $1 per share. All other outcomes pay $0.</p>
                <p><span className="font-semibold text-foreground">Prop Markets (Binary):</span> All stakes go into a pot. When resolved, the total pot is distributed proportionally to winners based on their stake amount. If you staked $50 out of $200 total winning stakes, you receive 25% of the total pot.</p>
                <div className="rounded-md bg-muted/50 border p-4">
                  <p className="font-semibold text-foreground text-sm mb-1">Example Prop Market Payout</p>
                  <div className="font-mono text-xs space-y-1">
                    <p>Total Yes Stakes: $300</p>
                    <p>Total No Stakes: $200</p>
                    <p>Total Pot: $500</p>
                    <p>---</p>
                    <p>Outcome: Yes wins</p>
                    <p>Your Yes Stake: $100 (33% of Yes pool)</p>
                    <p>Your Payout: $500 x 33% = $166.67</p>
                    <p>Your Profit: $66.67</p>
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Stellar Wallet & USDC" icon={Wallet}>
              <p className="text-muted-foreground">
                Prophecy runs on the Stellar testnet using USDC (a stablecoin pegged to $1 USD). You can trade with demo credits immediately, or connect a Stellar wallet for the full experience.
              </p>
              <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
                <p><span className="font-semibold text-foreground">Supported Wallets:</span> Freighter, xBull, Albedo, Lobstr, Rabet, Hana, Klever</p>
                <p><span className="font-semibold text-foreground">Network:</span> Stellar Testnet</p>
                <p><span className="font-semibold text-foreground">Asset:</span> USDC (testnet)</p>
                <p><span className="font-semibold text-foreground">Demo Credits:</span> New accounts receive up to $5,000 in demo credits for testing</p>
              </div>
              <div className="mt-3 rounded-md bg-muted/50 border p-3">
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Tip:</span> If using the app in an iframe (like Replit's webview), extension wallets like Freighter won't work. Open the app in a full browser tab to connect your wallet, or use WalletConnect when available.
                </p>
              </div>
            </SectionCard>

            <SectionCard title="Technical Architecture" icon={Lock}>
              <div className="flex flex-col gap-3 text-sm text-muted-foreground">
                <p>Prophecy is built for the <span className="font-semibold text-foreground">Stellar ZK Gaming Hackathon</span>, combining prediction markets with zero-knowledge proof verification.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border p-3">
                    <p className="font-semibold text-foreground text-xs mb-1">Frontend</p>
                    <p className="text-xs">React + TypeScript, Vite, TanStack Query, Tailwind CSS, shadcn/ui</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="font-semibold text-foreground text-xs mb-1">Backend</p>
                    <p className="text-xs">Node.js + Express, Drizzle ORM, PostgreSQL</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="font-semibold text-foreground text-xs mb-1">Blockchain</p>
                    <p className="text-xs">Stellar SDK, Stellar Wallet Kit, USDC on testnet</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="font-semibold text-foreground text-xs mb-1">ZK Proofs</p>
                    <p className="text-xs">Noir (UltraHonk), RISC Zero, Soroban verifier contracts</p>
                  </div>
                </div>
              </div>
            </SectionCard>

            <div className="flex flex-col items-center gap-4 py-4">
              <p className="text-center text-muted-foreground">Ready to start predicting?</p>
              <div className="flex gap-3 flex-wrap justify-center">
                <Link href="/props">
                  <Button data-testid="button-docs-go-to-markets">
                    <Zap className="mr-2 h-4 w-4" />
                    Browse Markets
                  </Button>
                </Link>
                <Link href="/">
                  <Button variant="outline" data-testid="button-docs-go-to-home">
                    <TrendingUp className="mr-2 h-4 w-4" />
                    F1 Championship
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground">
          <p>Prophecy Markets - ZK Prediction Markets on Stellar</p>
          <p className="mt-1">Powered by zero-knowledge proofs for trustless market resolution on Stellar testnet.</p>
        </div>
      </footer>
    </div>
  );
}
