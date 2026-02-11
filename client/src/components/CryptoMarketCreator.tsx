import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { useWallet } from "@/context/WalletContext";
import { useMarket } from "@/context/MarketContext";
import { useLocation } from "wouter";
import {
  TrendingUp,
  TrendingDown,
  Loader2,
  Zap,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  ExternalLink,
  Clock,
  CalendarClock,
} from "lucide-react";

interface CoinPrice {
  price: number;
  change24h: number;
  symbol: string;
  name: string;
}

export function CryptoMarketCreator() {
  const { toast } = useToast();
  const { walletAddress } = useWallet();
  const { userId } = useMarket();
  const [, navigate] = useLocation();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCoin, setSelectedCoin] = useState("bitcoin");
  const [targetPrice, setTargetPrice] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [stakeAmount, setStakeAmount] = useState("10");
  const [isCreating, setIsCreating] = useState(false);
  const [resolutionType, setResolutionType] = useState<"time-bound" | "event-based">("time-bound");
  const [resolutionDateTime, setResolutionDateTime] = useState("");

  const { data: prices = {}, isLoading: isLoadingPrices, refetch: refetchPrices } = useQuery<Record<string, CoinPrice>>({
    queryKey: ["/api/crypto/prices"],
    refetchInterval: 30000,
  });

  const handleSelectCoin = (coinId: string) => {
    setSelectedCoin(coinId);
    const coin = prices[coinId];
    if (coin) {
      const suggestedTarget = direction === "above"
        ? (coin.price * 1.05).toFixed(2)
        : (coin.price * 0.95).toFixed(2);
      setTargetPrice(suggestedTarget);
    }
    setCreateOpen(true);
  };

  const toLocalDateTimeString = (date: Date) => {
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const getMinDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);
    return toLocalDateTimeString(now);
  };

  const handleCreate = async () => {
    if (!userId || !walletAddress) {
      toast({ title: "Wallet Required", description: "Please connect your Stellar wallet to create a market.", variant: "destructive" });
      return;
    }

    const target = parseFloat(targetPrice);
    if (isNaN(target) || target <= 0) {
      toast({ title: "Invalid Price", description: "Please enter a valid target price.", variant: "destructive" });
      return;
    }

    if (resolutionType === "time-bound" && !resolutionDateTime) {
      toast({ title: "Error", description: "Please select a resolution date and time.", variant: "destructive" });
      return;
    }

    if (resolutionType === "time-bound" && resolutionDateTime) {
      const selectedTime = new Date(resolutionDateTime);
      if (selectedTime <= new Date()) {
        toast({ title: "Error", description: "Resolution time must be in the future.", variant: "destructive" });
        return;
      }
    }

    setIsCreating(true);
    try {
      const body: Record<string, unknown> = {
        creatorId: userId,
        coinId: selectedCoin,
        targetPrice: target,
        direction,
        stakeAmount: parseFloat(stakeAmount) || 10,
      };

      if (resolutionType === "time-bound" && resolutionDateTime) {
        body.expiresAt = new Date(resolutionDateTime).toISOString();
      }

      const response = await fetch("/api/crypto/create-price-market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to create market");
      }

      queryClient.invalidateQueries({ queryKey: ["/api/props"] });
      toast({
        title: "Crypto Market Created",
        description: `Market created for ${result.coin.symbol} ${direction} $${target.toLocaleString()}. Current price: $${result.currentPrice.toLocaleString()}.`,
      });
      setCreateOpen(false);
      navigate(`/props/${result.market.id}`);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create market", variant: "destructive" });
    } finally {
      setIsCreating(false);
    }
  };

  const coinList = Object.entries(prices);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Quick Create: Crypto Price Market
          </CardTitle>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => refetchPrices()}
            data-testid="button-refresh-prices"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Create a market linked to live CoinGecko prices. Resolution is automated - just click "Verify & Resolve" to fetch the live price and settle the market.
          </p>

          {isLoadingPrices ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : coinList.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Unable to load prices. Please try refreshing.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {coinList.map(([coinId, coin]) => (
                <button
                  key={coinId}
                  onClick={() => handleSelectCoin(coinId)}
                  className="flex items-center justify-between gap-3 rounded-md border p-3 text-left hover-elevate transition-all cursor-pointer w-full"
                  data-testid={`button-coin-${coinId}`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{coin.symbol}</p>
                    <p className="text-xs text-muted-foreground truncate">{coin.name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold tabular-nums">${coin.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                    <div className={`flex items-center gap-0.5 text-xs tabular-nums ${coin.change24h >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                      {coin.change24h >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                      {Math.abs(coin.change24h).toFixed(1)}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Create Crypto Price Market
            </DialogTitle>
            <DialogDescription>
              Create a prediction market tied to a live crypto price from CoinGecko. The market can be automatically resolved by fetching the current price.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {prices[selectedCoin] && (
              <div className="flex items-center justify-between gap-4 rounded-md bg-muted p-3 flex-wrap">
                <div>
                  <p className="text-sm font-semibold">{prices[selectedCoin].name} ({prices[selectedCoin].symbol})</p>
                  <p className="text-xs text-muted-foreground">Live from CoinGecko</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold tabular-nums">${prices[selectedCoin].price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                  <div className={`flex items-center justify-end gap-0.5 text-xs tabular-nums ${prices[selectedCoin].change24h >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                    {prices[selectedCoin].change24h >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                    {Math.abs(prices[selectedCoin].change24h).toFixed(2)}%
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-1 block">Direction</label>
              <Select value={direction} onValueChange={(v) => {
                setDirection(v as "above" | "below");
                const coin = prices[selectedCoin];
                if (coin) {
                  setTargetPrice(
                    v === "above"
                      ? (coin.price * 1.05).toFixed(2)
                      : (coin.price * 0.95).toFixed(2)
                  );
                }
              }}>
                <SelectTrigger data-testid="select-direction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="above">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-green-500" />
                      Price will go ABOVE target
                    </div>
                  </SelectItem>
                  <SelectItem value="below">
                    <div className="flex items-center gap-2">
                      <TrendingDown className="h-4 w-4 text-red-500" />
                      Price will go BELOW target
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Target Price (USD)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder="Enter target price"
                data-testid="input-target-price"
              />
              {prices[selectedCoin] && targetPrice && (
                <p className="text-xs text-muted-foreground mt-1">
                  {direction === "above" ? "Market resolves YES if" : "Market resolves YES if"} {prices[selectedCoin].symbol} is {direction} ${parseFloat(targetPrice).toLocaleString()}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Min Stake Amount (USDC)</label>
              <Input
                type="number"
                step="1"
                min="1"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                data-testid="input-crypto-stake"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <CalendarClock className="h-4 w-4 text-primary" />
                <label className="text-sm font-medium">Resolution Timing</label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setResolutionType("time-bound")}
                  className={`flex flex-col gap-1 rounded-md border p-3 text-left transition-colors ${
                    resolutionType === "time-bound"
                      ? "border-primary bg-primary/5"
                      : "border-border hover-elevate"
                  }`}
                  data-testid="button-crypto-time-bound"
                >
                  <div className="flex items-center gap-1.5">
                    <Clock className={`h-3.5 w-3.5 ${resolutionType === "time-bound" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-xs font-semibold">Time-Bound</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Resolves at a specific time</p>
                </button>
                <button
                  type="button"
                  onClick={() => setResolutionType("event-based")}
                  className={`flex flex-col gap-1 rounded-md border p-3 text-left transition-colors ${
                    resolutionType === "event-based"
                      ? "border-primary bg-primary/5"
                      : "border-border hover-elevate"
                  }`}
                  data-testid="button-crypto-event-based"
                >
                  <div className="flex items-center gap-1.5">
                    <Zap className={`h-3.5 w-3.5 ${resolutionType === "event-based" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-xs font-semibold">Event-Based</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Resolves when price hits target</p>
                </button>
              </div>
              {resolutionType === "time-bound" && (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      { label: "5 min", minutes: 5 },
                      { label: "10 min", minutes: 10 },
                      { label: "30 min", minutes: 30 },
                      { label: "1 hour", minutes: 60 },
                      { label: "4 hours", minutes: 240 },
                      { label: "1 day", minutes: 1440 },
                      { label: "1 week", minutes: 10080 },
                    ].map((preset) => {
                      const presetTime = new Date(Date.now() + preset.minutes * 60 * 1000);
                      const presetValue = toLocalDateTimeString(presetTime);
                      const isSelected = resolutionDateTime === presetValue;
                      return (
                        <Button
                          key={preset.label}
                          type="button"
                          size="sm"
                          variant={isSelected ? "default" : "outline"}
                          onClick={() => setResolutionDateTime(presetValue)}
                          data-testid={`button-crypto-preset-${preset.label.replace(/\s/g, "-")}`}
                        >
                          {preset.label}
                        </Button>
                      );
                    })}
                  </div>
                  <Input
                    type="datetime-local"
                    min={getMinDateTime()}
                    value={resolutionDateTime}
                    onChange={(e) => setResolutionDateTime(e.target.value)}
                    data-testid="input-crypto-resolution-datetime"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Pick a quick preset or choose a custom time.
                  </p>
                  {resolutionDateTime && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs">
                      <Clock className="h-3 w-3 text-primary" />
                      <span className="text-muted-foreground">
                        Resolves: <span className="font-medium text-foreground">{new Date(resolutionDateTime).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-md bg-primary/5 border border-primary/10 p-3">
              <div className="flex items-center gap-2 mb-1">
                <ExternalLink className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="text-xs font-semibold">Resolution Source</span>
              </div>
              <p className="text-xs text-muted-foreground">
                CoinGecko API - Price is fetched live from the public API. Anyone can click "Verify & Resolve" on the market detail page to fetch the current price and automatically resolve the market.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreate}
              disabled={isCreating || !targetPrice || parseFloat(targetPrice) <= 0 || !walletAddress || (resolutionType === "time-bound" && !resolutionDateTime)}
              data-testid="button-confirm-crypto-market"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Zap className="mr-2 h-4 w-4" />
                  Create Market
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
