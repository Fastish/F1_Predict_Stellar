import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useWallet } from "@/context/WalletContext";
import { useMarket } from "@/context/MarketContext";
import { Link } from "wouter";
import {
  Plus,
  TrendingUp,
  TrendingDown,
  Users,
  Shield,
  Clock,
  DollarSign,
  Zap,
  ArrowRight,
  Filter,
  AlertCircle,
  FileCheck,
} from "lucide-react";

interface PropMarket {
  id: string;
  creatorId: string;
  question: string;
  description: string | null;
  outcomeYesLabel: string;
  outcomeNoLabel: string;
  category: string;
  resolutionSource: string | null;
  stakeAmount: number;
  totalYesStake: number;
  totalNoStake: number;
  yesPositions: number;
  noPositions: number;
  status: string;
  resolvedOutcome: string | null;
  expiresAt: string | null;
  createdAt: string;
  creatorName: string;
  positionCount: number;
  resolutionCount: number;
  yesOdds: number;
  noOdds: number;
}

const CATEGORIES = [
  { value: "all", label: "All Markets" },
  { value: "sports", label: "Sports" },
  { value: "crypto", label: "Crypto" },
  { value: "politics", label: "Politics" },
  { value: "entertainment", label: "Entertainment" },
  { value: "general", label: "General" },
];

function PropMarketCard({ market }: { market: PropMarket }) {
  const totalStake = market.totalYesStake + market.totalNoStake;
  const yesPercent = Math.round(market.yesOdds * 100);
  const noPercent = Math.round(market.noOdds * 100);

  const statusColor =
    market.status === "open"
      ? "text-green-500 dark:text-green-400"
      : market.status === "resolved"
        ? "text-blue-500 dark:text-blue-400"
        : "text-muted-foreground";

  return (
    <Link href={`/props/${market.id}`}>
      <Card className="group cursor-pointer hover-elevate transition-all" data-testid={`card-prop-market-${market.id}`}>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge variant="outline" className="text-xs">
                  {market.category.toUpperCase()}
                </Badge>
                <span className={`text-xs font-medium ${statusColor}`}>
                  {market.status === "open" ? "OPEN" : market.status === "resolved" ? "RESOLVED" : market.status.toUpperCase()}
                </span>
              </div>
              <h3 className="text-sm font-semibold leading-tight line-clamp-2" data-testid={`text-prop-question-${market.id}`}>
                {market.question}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-green-600 dark:text-green-400">{market.outcomeYesLabel}</span>
                <span className="text-xs font-bold tabular-nums text-green-600 dark:text-green-400">{yesPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-green-500 dark:bg-green-400 transition-all"
                  style={{ width: `${yesPercent}%` }}
                />
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-red-600 dark:text-red-400">{market.outcomeNoLabel}</span>
                <span className="text-xs font-bold tabular-nums text-red-600 dark:text-red-400">{noPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-red-500 dark:bg-red-400 transition-all"
                  style={{ width: `${noPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <DollarSign className="h-3 w-3" />
                <span className="tabular-nums">${totalStake.toFixed(2)} pot</span>
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3" />
                <span className="tabular-nums">{market.positionCount}</span>
              </span>
            </div>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {new Date(market.createdAt).toLocaleDateString()}
            </span>
          </div>

          {market.status === "resolved" && market.resolvedOutcome && (
            <div className="flex items-center gap-2 rounded-md bg-blue-500/10 px-3 py-1.5">
              <Shield className="h-3.5 w-3.5 text-blue-500" />
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Resolved: {market.resolvedOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export default function PropMarkets() {
  const { toast } = useToast();
  const { walletAddress } = useWallet();
  const [createOpen, setCreateOpen] = useState(false);
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [yesLabel, setYesLabel] = useState("Yes");
  const [noLabel, setNoLabel] = useState("No");
  const [marketCategory, setMarketCategory] = useState("general");
  const [resolutionSource, setResolutionSource] = useState("");
  const [resolutionSourceUrl, setResolutionSourceUrl] = useState("");
  const [resolutionCriteriaYes, setResolutionCriteriaYes] = useState("");
  const [resolutionCriteriaNo, setResolutionCriteriaNo] = useState("");
  const [stakeAmount, setStakeAmount] = useState("10");
  const [isCreating, setIsCreating] = useState(false);

  const { userId } = useMarket();
  const { data: user } = useQuery<{ id: string; username: string; balance: number }>({
    queryKey: ["/api/users", userId],
    enabled: !!userId,
  });

  const { data: markets = [], isLoading } = useQuery<PropMarket[]>({
    queryKey: ["/api/props", category === "all" ? "" : category, statusFilter === "all" ? "" : statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category !== "all") params.set("category", category);
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/props?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const handleCreate = async () => {
    if (!user?.id) {
      toast({ title: "Error", description: "Please wait, loading your account...", variant: "destructive" });
      return;
    }
    if (question.length < 10) {
      toast({ title: "Error", description: "Question must be at least 10 characters", variant: "destructive" });
      return;
    }
    if (resolutionSource.length < 10) {
      toast({ title: "Error", description: "Resolution source must be at least 10 characters", variant: "destructive" });
      return;
    }
    if (resolutionCriteriaYes.length < 5) {
      toast({ title: "Error", description: "Please define what counts as the YES outcome (at least 5 characters)", variant: "destructive" });
      return;
    }
    if (resolutionCriteriaNo.length < 5) {
      toast({ title: "Error", description: "Please define what counts as the NO outcome (at least 5 characters)", variant: "destructive" });
      return;
    }

    setIsCreating(true);
    try {
      await apiRequest("POST", "/api/props", {
        creatorId: user.id,
        question,
        description: description || undefined,
        outcomeYesLabel: yesLabel || "Yes",
        outcomeNoLabel: noLabel || "No",
        category: marketCategory,
        resolutionSource,
        resolutionSourceUrl: resolutionSourceUrl || undefined,
        resolutionCriteriaYes,
        resolutionCriteriaNo,
        stakeAmount: parseFloat(stakeAmount) || 10,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/props"] });
      toast({ title: "Market Created", description: "Your prediction market is now open for trading." });
      setCreateOpen(false);
      setQuestion("");
      setDescription("");
      setResolutionSource("");
      setResolutionSourceUrl("");
      setResolutionCriteriaYes("");
      setResolutionCriteriaNo("");
      setYesLabel("Yes");
      setNoLabel("No");
      setStakeAmount("10");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create market", variant: "destructive" });
    } finally {
      setIsCreating(false);
    }
  };

  const openMarkets = markets.filter((m) => m.status === "open");
  const resolvedMarkets = markets.filter((m) => m.status === "resolved");

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="relative overflow-hidden py-12 md:py-16">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
        <div className="relative z-10 mx-auto max-w-7xl px-4">
          <div className="flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5 backdrop-blur-sm">
                <Zap className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">ZK-Verified Prediction Markets</span>
              </div>
              <h1 className="mb-3 text-3xl font-bold tracking-tight md:text-4xl" data-testid="text-props-title">
                Prop Markets
              </h1>
              <p className="text-muted-foreground md:text-lg">
                Create predictions on anything. Community members verify outcomes with zero-knowledge proofs. Winners take the pot.
              </p>
            </div>
            <Button onClick={() => {
              if (!walletAddress) {
                toast({ title: "Wallet Required", description: "Please connect your Stellar wallet before creating a market.", variant: "destructive" });
                return;
              }
              setCreateOpen(true);
            }} data-testid="button-create-market">
              <Plus className="mr-2 h-4 w-4" />
              Create Market
            </Button>
          </div>
        </div>
      </section>

      <section className="py-8">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-6 flex items-center gap-3 flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <div className="flex gap-1 flex-wrap">
              {CATEGORIES.map((cat) => (
                <Button
                  key={cat.value}
                  variant={category === cat.value ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setCategory(cat.value)}
                  data-testid={`button-filter-${cat.value}`}
                >
                  {cat.label}
                </Button>
              ))}
            </div>
          </div>

          <Tabs defaultValue="open" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="open" data-testid="tab-open-markets" className="gap-2">
                <TrendingUp className="h-4 w-4" />
                Open ({openMarkets.length})
              </TabsTrigger>
              <TabsTrigger value="resolved" data-testid="tab-resolved-markets" className="gap-2">
                <Shield className="h-4 w-4" />
                Resolved ({resolvedMarkets.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="open">
              {isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[...Array(6)].map((_, i) => (
                    <Skeleton key={i} className="h-48 rounded-lg" />
                  ))}
                </div>
              ) : openMarkets.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <AlertCircle className="h-12 w-12 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground mb-4">No open markets yet. Be the first to create one.</p>
                    <Button onClick={() => {
                      if (!walletAddress) {
                        toast({ title: "Wallet Required", description: "Please connect your Stellar wallet before creating a market.", variant: "destructive" });
                        return;
                      }
                      setCreateOpen(true);
                    }} data-testid="button-create-first">
                      <Plus className="mr-2 h-4 w-4" />
                      Create Market
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {openMarkets.map((market) => (
                    <PropMarketCard key={market.id} market={market} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="resolved">
              {resolvedMarkets.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Shield className="h-12 w-12 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground">No resolved markets yet.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {resolvedMarkets.map((market) => (
                    <PropMarketCard key={market.id} market={market} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Prediction Market</DialogTitle>
            <DialogDescription>
              Define a binary outcome question. Anyone can take a position, and the market is resolved with a ZK proof.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Question</label>
              <Textarea
                placeholder="Will Bitcoin exceed $100k by end of Q1 2026?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="resize-none"
                data-testid="input-market-question"
              />
              <p className="text-xs text-muted-foreground mt-1">{question.length}/500 characters (min 10)</p>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Description (optional)</label>
              <Textarea
                placeholder="Additional context about how this market should be resolved..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="resize-none"
                data-testid="input-market-description"
              />
            </div>

            <div className="rounded-md border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2 mb-1">
                <FileCheck className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold">Resolution Source</span>
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">Data Source</label>
                <Textarea
                  placeholder="e.g. CoinGecko BTC/USD price at 11:59 PM UTC on March 31, 2026"
                  value={resolutionSource}
                  onChange={(e) => setResolutionSource(e.target.value)}
                  className="resize-none"
                  data-testid="input-resolution-source"
                />
                <p className="text-xs text-muted-foreground mt-1">Describe the data source used to determine the outcome. Min 10 characters.</p>
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">Source URL (optional)</label>
                <Input
                  placeholder="https://www.coingecko.com/en/coins/bitcoin"
                  value={resolutionSourceUrl}
                  onChange={(e) => setResolutionSourceUrl(e.target.value)}
                  data-testid="input-resolution-source-url"
                />
                <p className="text-xs text-muted-foreground mt-1">Link to the exact data source. Resolvers must reference this same source.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">What counts as "{yesLabel || "Yes"}"?</label>
                  <Textarea
                    placeholder="e.g. BTC price is above $100,000"
                    value={resolutionCriteriaYes}
                    onChange={(e) => setResolutionCriteriaYes(e.target.value)}
                    className="resize-none text-sm"
                    data-testid="input-criteria-yes"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">What counts as "{noLabel || "No"}"?</label>
                  <Textarea
                    placeholder="e.g. BTC price is at or below $100,000"
                    value={resolutionCriteriaNo}
                    onChange={(e) => setResolutionCriteriaNo(e.target.value)}
                    className="resize-none text-sm"
                    data-testid="input-criteria-no"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Outcome A Label</label>
                <Input
                  placeholder="Yes"
                  value={yesLabel}
                  onChange={(e) => setYesLabel(e.target.value)}
                  data-testid="input-yes-label"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Outcome B Label</label>
                <Input
                  placeholder="No"
                  value={noLabel}
                  onChange={(e) => setNoLabel(e.target.value)}
                  data-testid="input-no-label"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Category</label>
                <Select value={marketCategory} onValueChange={setMarketCategory}>
                  <SelectTrigger data-testid="select-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sports">Sports</SelectItem>
                    <SelectItem value="crypto">Crypto</SelectItem>
                    <SelectItem value="politics">Politics</SelectItem>
                    <SelectItem value="entertainment">Entertainment</SelectItem>
                    <SelectItem value="general">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Min Stake ($)</label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={stakeAmount}
                  onChange={(e) => setStakeAmount(e.target.value)}
                  data-testid="input-stake-amount"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} data-testid="button-cancel-create">
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isCreating || question.length < 10 || resolutionSource.length < 10 || resolutionCriteriaYes.length < 5 || resolutionCriteriaNo.length < 5} data-testid="button-submit-market">
              {isCreating ? "Creating..." : "Create Market"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground">
          <p>Prophecy Markets - ZK Prediction Markets on Stellar</p>
          <p className="mt-1">Powered by zero-knowledge proofs for trustless market resolution on Stellar testnet.</p>
        </div>
      </footer>
    </div>
  );
}
