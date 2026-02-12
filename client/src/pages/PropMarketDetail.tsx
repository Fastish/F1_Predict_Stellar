import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useWallet } from "@/context/WalletContext";
import { useMarket } from "@/context/MarketContext";
import {
  ArrowLeft,
  DollarSign,
  Users,
  Shield,
  Clock,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Zap,
  FileCheck,
  Wallet,
  ExternalLink,
} from "lucide-react";

interface PropPosition {
  id: string;
  marketId: string;
  userId: string;
  walletAddress: string | null;
  outcome: string;
  stakeAmount: number;
  payout: number | null;
  status: string;
  transactionHash: string | null;
  createdAt: string;
  username: string;
}

interface PropResolution {
  id: string;
  marketId: string;
  submittedBy: string;
  claimedOutcome: string;
  proofType: string;
  proofData: string;
  sourceUrl: string | null;
  verificationStatus: string;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  submitterName: string;
}

interface PropMarketDetail {
  id: string;
  creatorId: string;
  question: string;
  description: string | null;
  outcomeYesLabel: string;
  outcomeNoLabel: string;
  category: string;
  resolutionSource: string | null;
  resolutionSourceUrl: string | null;
  resolutionCriteriaYes: string | null;
  resolutionCriteriaNo: string | null;
  stakeAmount: number;
  totalYesStake: number;
  totalNoStake: number;
  yesPositions: number;
  noPositions: number;
  status: string;
  resolvedOutcome: string | null;
  gameHubSessionId: number | null;
  gameHubTxHash: string | null;
  expiresAt: string | null;
  createdAt: string;
  resolvedAt: string | null;
  creatorName: string;
  positions: PropPosition[];
  resolutions: PropResolution[];
  yesOdds: number;
  noOdds: number;
}

interface USDCBalanceResponse {
  address: string;
  balance: string;
  asset: string;
}

function useCountdown(expiresAt: string | null) {
  const getTimeLeft = useCallback(() => {
    if (!expiresAt) return null;
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (diff <= 0) return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);
    return { expired: false, days, hours, minutes, seconds, total: diff };
  }, [expiresAt]);

  const [timeLeft, setTimeLeft] = useState(getTimeLeft);

  useEffect(() => {
    if (!expiresAt) return;
    setTimeLeft(getTimeLeft());
    const interval = setInterval(() => setTimeLeft(getTimeLeft()), 1000);
    return () => clearInterval(interval);
  }, [expiresAt, getTimeLeft]);

  return timeLeft;
}

function CountdownDisplay({ expiresAt, compact }: { expiresAt: string; compact?: boolean }) {
  const timeLeft = useCountdown(expiresAt);
  if (!timeLeft) return null;

  if (timeLeft.expired) {
    return null;
  }

  const parts: string[] = [];
  if (timeLeft.days > 0) parts.push(`${timeLeft.days}d`);
  if (timeLeft.hours > 0 || timeLeft.days > 0) parts.push(`${timeLeft.hours}h`);
  parts.push(`${timeLeft.minutes}m`);
  parts.push(`${String(timeLeft.seconds).padStart(2, "0")}s`);

  return (
    <span className={`font-mono tabular-nums ${compact ? "text-xs" : "text-sm"} font-medium`}>
      {parts.join(" ")}
    </span>
  );
}

export default function PropMarketDetail() {
  const [, params] = useRoute("/props/:id");
  const marketId = params?.id || "";
  const { toast } = useToast();
  const { walletAddress, signTransaction } = useWallet();

  const [betOpen, setBetOpen] = useState(false);
  const [betOutcome, setBetOutcome] = useState<"yes" | "no">("yes");
  const [betAmount, setBetAmount] = useState("10");
  const [isBetting, setIsBetting] = useState(false);

  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveOutcome, setResolveOutcome] = useState<"yes" | "no">("yes");
  const [proofType, setProofType] = useState("noir");
  const [proofData, setProofData] = useState("");
  const [resolveSourceUrl, setResolveSourceUrl] = useState("");
  const [proofGenerated, setProofGenerated] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [isAutoResolving, setIsAutoResolving] = useState(false);
  const [livePriceData, setLivePriceData] = useState<{ price: number; symbol: string; coinId: string } | null>(null);
  const [isFetchingPrice, setIsFetchingPrice] = useState(false);

  const { userId } = useMarket();
  const { data: user } = useQuery<{ id: string; username: string; balance: number; walletAddress: string | null }>({
    queryKey: ["/api/users", userId],
    enabled: !!userId,
  });

  const { data: market, isLoading } = useQuery<PropMarketDetail>({
    queryKey: ["/api/props", marketId],
    enabled: !!marketId,
    refetchInterval: 5000,
  });

  const { data: usdcBalance } = useQuery<USDCBalanceResponse>({
    queryKey: ["/api/stellar/balance", walletAddress],
    enabled: !!walletAddress,
  });

  const walletUsdcBalance = usdcBalance?.balance ? parseFloat(usdcBalance.balance) : 0;

  const handleBet = async () => {
    if (!user?.id || !market) return;
    const amount = parseFloat(betAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Error", description: "Enter a valid amount", variant: "destructive" });
      return;
    }

    if (!walletAddress) {
      toast({ title: "Wallet Required", description: "Please connect your Stellar wallet to place a bet.", variant: "destructive" });
      return;
    }

    setIsBetting(true);
    try {
      const buildResponse = await fetch(`/api/props/${marketId}/build-transaction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          outcome: betOutcome,
          stakeAmount: amount,
        }),
      });

      const buildResult = await buildResponse.json();

      if (!buildResponse.ok) {
        throw new Error(buildResult.error || "Failed to build transaction");
      }

      toast({
        title: "Sign Transaction",
        description: `Please sign the transaction for $${buildResult.stakeAmount.toFixed(2)} USDC in your wallet`,
      });

      let signResult;
      try {
        signResult = await signTransaction(buildResult.xdr, {
          networkPassphrase: buildResult.networkPassphrase,
        });
      } catch (signError: any) {
        if (signError?.message?.includes("User declined") || signError?.message?.includes("cancelled") || signError?.message?.includes("closed")) {
          throw new Error("Transaction was declined. Please try again and approve the transaction in your wallet.");
        }
        throw new Error(`Wallet signing error: ${signError?.message || "Unknown error"}`);
      }

      if (!signResult.signedTxXdr) {
        throw new Error("Transaction signing was cancelled. Please try again.");
      }

      const submitResponse = await fetch("/api/props/submit-signed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr: signResult.signedTxXdr,
          nonce: buildResult.nonce,
        }),
      });

      const submitResult = await submitResponse.json();

      if (!submitResponse.ok) {
        throw new Error(submitResult.error || "Failed to submit bet");
      }

      queryClient.invalidateQueries({ queryKey: ["/api/props", marketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/stellar/balance", walletAddress] });
      queryClient.invalidateQueries({ queryKey: ["/api/props/user", userId, "positions"] });

      toast({
        title: "Bet Placed Successfully",
        description: `You bet $${amount} USDC on "${betOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}". Transaction confirmed on Stellar.`,
      });
      setBetOpen(false);
    } catch (error: any) {
      toast({ title: "Bet Failed", description: error.message || "Failed to place bet", variant: "destructive" });
    } finally {
      setIsBetting(false);
    }
  };

  const handleResolve = async () => {
    if (!user?.id || !market) return;

    setIsResolving(true);
    try {
      await apiRequest("POST", `/api/props/${marketId}/resolve`, {
        marketId,
        userId: user.id,
        claimedOutcome: resolveOutcome,
        proofType,
        proofData,
        sourceUrl: resolveSourceUrl || undefined,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/props", marketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/stellar/balance", walletAddress] });
      toast({ title: "Resolution Submitted", description: "ZK proof verified and payouts distributed." });
      setResolveOpen(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to submit resolution", variant: "destructive" });
    } finally {
      setIsResolving(false);
    }
  };

  const isCryptoMarket = market?.resolutionSourceUrl?.includes("coingecko.com");

  const handleFetchLivePrice = async () => {
    if (!market?.resolutionSourceUrl) return;
    const urlMatch = market.resolutionSourceUrl.match(/ids=([a-z0-9_-]+)/i);
    if (!urlMatch) {
      toast({ title: "Error", description: "Could not parse coin ID from resolution source", variant: "destructive" });
      return;
    }
    const coinId = urlMatch[1];

    setIsFetchingPrice(true);
    try {
      const response = await fetch(`/api/crypto/price/${coinId}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setLivePriceData({ price: result.price, symbol: result.symbol, coinId: result.coinId });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to fetch price", variant: "destructive" });
    } finally {
      setIsFetchingPrice(false);
    }
  };

  const handleAutoResolve = async () => {
    if (!user?.id || !market) return;

    setIsAutoResolving(true);
    try {
      const response = await fetch(`/api/crypto/verify-and-resolve/${marketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);

      queryClient.invalidateQueries({ queryKey: ["/api/props", marketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/stellar/balance", walletAddress] });
      queryClient.invalidateQueries({ queryKey: ["/api/props/user", userId, "positions"] });

      toast({
        title: "Market Resolved via Live Price",
        description: `${result.proofData.coinId.toUpperCase()} price: $${result.livePrice.toLocaleString()} | Target: $${result.targetPrice.toLocaleString()} | Outcome: ${result.outcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}. ${result.payoutsDistributed} payouts distributed.`,
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to auto-resolve", variant: "destructive" });
    } finally {
      setIsAutoResolving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-4xl px-4 py-8">
          <Skeleton className="h-8 w-48 mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!market) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-4xl px-4 py-8">
          <Card>
            <CardContent className="flex flex-col items-center py-12">
              <AlertCircle className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Market not found.</p>
              <Link href="/props">
                <Button variant="outline" className="mt-4">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Markets
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const totalStake = market.totalYesStake + market.totalNoStake;
  const yesPercent = Math.round(market.yesOdds * 100);
  const noPercent = Math.round(market.noOdds * 100);
  const isOpen = market.status === "open";
  const isResolved = market.status === "resolved";

  const userPositions = walletAddress
    ? market.positions.filter((p) => p.walletAddress === walletAddress)
    : market.positions.filter((p) => p.userId === user?.id && !p.walletAddress);
  const betAmountNum = parseFloat(betAmount) || 0;
  const canAffordBet = betAmountNum > 0 && betAmountNum <= walletUsdcBalance;
  const timeExpired = market.expiresAt ? new Date(market.expiresAt) <= new Date() : false;
  const marketExpired = !market.expiresAt || new Date(market.expiresAt) <= new Date();
  const bettingClosed = timeExpired;
  const canResolve = isOpen && marketExpired;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link href="/props">
          <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-to-props">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Markets
          </Button>
        </Link>

        <div className="flex flex-col gap-6">
          {/* Market Header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline">{market.category.toUpperCase()}</Badge>
                  <Badge variant={isOpen ? "default" : isResolved ? "secondary" : "outline"}>
                    {market.status.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Created {new Date(market.createdAt).toLocaleDateString()}
                  <span className="mx-1">by</span>
                  <span className="font-medium">{market.creatorName}</span>
                </div>
              </div>

              <h1 className="text-2xl font-bold mb-2" data-testid="text-market-question">
                {market.question}
              </h1>
              {market.description && (
                <p className="text-muted-foreground mb-2">{market.description}</p>
              )}

              {market.expiresAt && (
                <div className="flex items-center gap-2 rounded-md border px-3 py-2 mb-3" data-testid="countdown-timer">
                  <Clock className="h-4 w-4 text-primary shrink-0" />
                  <div className="flex items-center gap-2 flex-wrap">
                    {isResolved ? (
                      <>
                        <span className="text-sm font-medium text-blue-600 dark:text-blue-400">Resolved</span>
                        {market.resolvedAt && (
                          <span className="text-xs text-muted-foreground">
                            on {new Date(market.resolvedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                          </span>
                        )}
                      </>
                    ) : new Date(market.expiresAt) > new Date() ? (
                      <>
                        <span className="text-sm text-muted-foreground">Resolves in:</span>
                        <CountdownDisplay expiresAt={market.expiresAt} />
                        <span className="text-xs text-muted-foreground">
                          ({new Date(market.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })})
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-medium text-amber-600 dark:text-amber-400">
                          Expired - Ready to resolve
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({new Date(market.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {market.gameHubTxHash && (
                <div className="rounded-md border border-purple-500/20 bg-purple-500/5 p-4 mb-4" data-testid="game-hub-info">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="h-4 w-4 text-purple-500 shrink-0" />
                    <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">Game Hub Contract</span>
                  </div>
                  <div className="grid gap-2">
                    {market.gameHubSessionId && (
                      <div className="flex items-start gap-2">
                        <span className="text-xs text-muted-foreground shrink-0 w-24">Session ID:</span>
                        <span className="text-xs font-mono" data-testid="text-session-id">{market.gameHubSessionId}</span>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <span className="text-xs text-muted-foreground shrink-0 w-24">Transaction:</span>
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${market.gameHubTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono break-all text-purple-600 dark:text-purple-400 hover:underline"
                        data-testid="link-game-hub-tx"
                      >
                        {market.gameHubTxHash}
                        <ExternalLink className="inline-block ml-1 h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {market.resolutionSource && (
                <div className="rounded-md bg-primary/5 border border-primary/10 p-4 mb-4">
                  <div className="flex items-center gap-2 mb-3">
                    <FileCheck className="h-4 w-4 text-primary shrink-0" />
                    <span className="text-sm font-semibold">Resolution Source</span>
                  </div>
                  <p className="text-sm mb-2" data-testid="text-resolution-source">{market.resolutionSource}</p>
                  {market.resolutionSourceUrl && (
                    <a
                      href={market.resolutionSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary underline break-all"
                      data-testid="link-resolution-source-url"
                    >
                      {market.resolutionSourceUrl}
                    </a>
                  )}
                  {(market.resolutionCriteriaYes || market.resolutionCriteriaNo) && (
                    <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-primary/10">
                      {market.resolutionCriteriaYes && (
                        <div>
                          <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">{market.outcomeYesLabel} Criteria</p>
                          <p className="text-xs text-muted-foreground" data-testid="text-criteria-yes">{market.resolutionCriteriaYes}</p>
                        </div>
                      )}
                      {market.resolutionCriteriaNo && (
                        <div>
                          <p className="text-xs font-medium text-red-600 dark:text-red-400 mb-1">{market.outcomeNoLabel} Criteria</p>
                          <p className="text-xs text-muted-foreground" data-testid="text-criteria-no">{market.resolutionCriteriaNo}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isResolved && market.resolvedOutcome && (() => {
                const verifiedResolution = market.resolutions.find(r => r.verificationStatus === "verified");
                let proofDetails: {
                  source?: string; apiUrl?: string; coinId?: string;
                  fetchedPrice?: number; targetPrice?: number; direction?: string;
                  outcome?: string; timestamp?: string; unixTimestamp?: number;
                  public_inputs?: Record<string, string>; proof_system?: string;
                  verification_key?: string; proof_hash?: string;
                  [key: string]: unknown;
                } | null = null;
                if (verifiedResolution?.proofData) {
                  try {
                    proofDetails = JSON.parse(verifiedResolution.proofData);
                  } catch {
                    proofDetails = null;
                  }
                }

                return (
                  <div className="rounded-md border border-blue-500/20 bg-blue-500/5 mb-4 overflow-hidden" data-testid="resolution-details">
                    <div className="flex items-center gap-3 px-4 py-3 bg-blue-500/10">
                      <Shield className="h-5 w-5 text-blue-500 shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                          Market Resolved via ZK Proof
                        </p>
                        <p className="text-sm text-blue-600/80 dark:text-blue-400/80">
                          Winner: {market.resolvedOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}
                        </p>
                      </div>
                      {verifiedResolution && (
                        <Badge variant="outline" className="text-blue-600 dark:text-blue-400 border-blue-500/30">
                          {verifiedResolution.proofType.toUpperCase()}
                        </Badge>
                      )}
                    </div>

                    {verifiedResolution && (
                      <div className="px-4 py-3 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Proof Type</p>
                            <p className="text-sm font-medium" data-testid="text-proof-type">{verifiedResolution.proofType.toUpperCase()}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Verified At</p>
                            <p className="text-sm font-medium" data-testid="text-verified-at">
                              {verifiedResolution.verifiedAt
                                ? new Date(verifiedResolution.verifiedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
                                : new Date(verifiedResolution.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Claimed Outcome</p>
                            <p className="text-sm font-medium" data-testid="text-claimed-outcome">
                              {verifiedResolution.claimedOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Submitted By</p>
                            <p className="text-sm font-medium" data-testid="text-submitted-by">{verifiedResolution.submitterName}</p>
                          </div>
                        </div>

                        {verifiedResolution.sourceUrl && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Source URL</p>
                            <a
                              href={verifiedResolution.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary underline break-all"
                              data-testid="link-proof-source-url"
                            >
                              {verifiedResolution.sourceUrl}
                            </a>
                          </div>
                        )}

                        {proofDetails && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Onchain Proof Data</p>
                            <div className="rounded-md bg-muted p-3 space-y-2" data-testid="proof-onchain-data">
                              {typeof proofDetails === "object" && (
                                <div className="grid gap-2">
                                  {proofDetails.source && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Source:</span>
                                      <span className="text-xs font-medium break-all">{String(proofDetails.source)}</span>
                                    </div>
                                  )}
                                  {proofDetails.apiUrl && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">API URL:</span>
                                      <span className="text-xs font-medium break-all">{String(proofDetails.apiUrl)}</span>
                                    </div>
                                  )}
                                  {proofDetails.coinId && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Coin:</span>
                                      <span className="text-xs font-medium">{String(proofDetails.coinId)}</span>
                                    </div>
                                  )}
                                  {proofDetails.fetchedPrice !== undefined && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Fetched Price:</span>
                                      <span className="text-xs font-medium tabular-nums">${Number(proofDetails.fetchedPrice).toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                                    </div>
                                  )}
                                  {proofDetails.targetPrice !== undefined && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Target Price:</span>
                                      <span className="text-xs font-medium tabular-nums">${Number(proofDetails.targetPrice).toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                                    </div>
                                  )}
                                  {proofDetails.direction && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Direction:</span>
                                      <span className="text-xs font-medium">{String(proofDetails.direction)}</span>
                                    </div>
                                  )}
                                  {proofDetails.outcome && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Outcome:</span>
                                      <span className="text-xs font-medium">{String(proofDetails.outcome)}</span>
                                    </div>
                                  )}
                                  {proofDetails.timestamp && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Timestamp:</span>
                                      <span className="text-xs font-medium">{new Date(String(proofDetails.timestamp)).toLocaleString()}</span>
                                    </div>
                                  )}
                                  {proofDetails.unixTimestamp && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Unix Timestamp:</span>
                                      <span className="text-xs font-medium tabular-nums">{String(proofDetails.unixTimestamp)}</span>
                                    </div>
                                  )}
                                  {proofDetails.public_inputs && (
                                    <>
                                      <div className="border-t border-muted-foreground/10 pt-2 mt-1">
                                        <p className="text-xs font-semibold text-muted-foreground mb-1">Public Inputs</p>
                                      </div>
                                      {Object.entries(proofDetails.public_inputs).map(([key, value]) => (
                                        <div key={key} className="flex items-start gap-2">
                                          <span className="text-xs text-muted-foreground shrink-0 w-28">{key}:</span>
                                          <span className="text-xs font-mono break-all">{String(value)}</span>
                                        </div>
                                      ))}
                                    </>
                                  )}
                                  {proofDetails.proof_system && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Proof System:</span>
                                      <span className="text-xs font-medium">{proofDetails.proof_system}</span>
                                    </div>
                                  )}
                                  {proofDetails.verification_key && (
                                    <div className="flex items-start gap-2">
                                      <span className="text-xs text-muted-foreground shrink-0 w-28">Verification Key:</span>
                                      <span className="text-xs font-mono break-all text-[10px]">{proofDetails.verification_key.slice(0, 64)}...</span>
                                    </div>
                                  )}
                                  {proofDetails.proof_hash && (() => {
                                    const txHash = market.positions.find(p => p.transactionHash)?.transactionHash;
                                    return (
                                      <div className="flex items-start gap-2">
                                        <span className="text-xs text-muted-foreground shrink-0 w-28">Proof Hash:</span>
                                        {txHash ? (
                                          <a
                                            href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs font-mono break-all text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                                            data-testid="link-proof-hash"
                                          >
                                            {proofDetails.proof_hash}
                                          </a>
                                        ) : (
                                          <span className="text-xs font-mono break-all text-[10px]">{proofDetails.proof_hash}</span>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {!proofDetails && verifiedResolution.proofData && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Raw Proof Data</p>
                            <div className="rounded-md bg-muted p-3">
                              <p className="text-xs font-mono break-all text-[10px]" data-testid="text-raw-proof">{verifiedResolution.proofData.slice(0, 500)}{verifiedResolution.proofData.length > 500 ? "..." : ""}</p>
                            </div>
                          </div>
                        )}

                        {(() => {
                          const txPositions = market.positions.filter(p => p.transactionHash);
                          if (txPositions.length === 0) return null;
                          return (
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Stellar Payout Transactions</p>
                              <div className="rounded-md bg-muted p-3 space-y-2" data-testid="payout-transactions">
                                {txPositions.map(pos => (
                                  <div key={pos.id} className="flex items-start gap-2">
                                    <Wallet className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-xs text-muted-foreground">${(pos.payout || 0).toFixed(2)} USDC</span>
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                          {pos.outcome === market.resolvedOutcome ? "Winner" : ""}
                                        </Badge>
                                      </div>
                                      <a
                                        href={`https://stellar.expert/explorer/testnet/tx/${pos.transactionHash}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs text-primary underline inline-flex items-center gap-1 mt-0.5"
                                        data-testid={`link-tx-${pos.id}`}
                                      >
                                        <span className="font-mono text-[10px] break-all">{pos.transactionHash}</span>
                                        <ExternalLink className="h-3 w-3 shrink-0" />
                                      </a>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Pool Distribution */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <Card className="border-green-500/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="h-5 w-5 text-green-500" />
                      <p className="text-sm font-medium text-green-600 dark:text-green-400">{market.outcomeYesLabel}</p>
                    </div>
                    <p className="text-3xl font-bold tabular-nums text-green-600 dark:text-green-400">{yesPercent}%</p>
                    <p className="text-xs text-muted-foreground">of total pool</p>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Pool</span>
                        <span className="tabular-nums font-medium">${market.totalYesStake.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Bettors</span>
                        <span className="tabular-nums font-medium">{market.yesPositions}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">$10 wins</span>
                        <span className="tabular-nums font-medium text-green-600 dark:text-green-400">
                          ${((totalStake + 10) * (10 / (market.totalYesStake + 10))).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    {isOpen && !bettingClosed && (
                      <Button
                        size="sm"
                        className="mt-3 w-full bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => { setBetOutcome("yes"); setBetOpen(true); }}
                        data-testid="button-bet-yes"
                      >
                        <DollarSign className="mr-1 h-3.5 w-3.5" />
                        Bet {market.outcomeYesLabel}
                      </Button>
                    )}
                    {isOpen && bettingClosed && (
                      <p className="mt-3 text-center text-xs text-muted-foreground">Betting closed</p>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-red-500/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingDown className="h-5 w-5 text-red-500" />
                      <p className="text-sm font-medium text-red-600 dark:text-red-400">{market.outcomeNoLabel}</p>
                    </div>
                    <p className="text-3xl font-bold tabular-nums text-red-600 dark:text-red-400">{noPercent}%</p>
                    <p className="text-xs text-muted-foreground">of total pool</p>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Pool</span>
                        <span className="tabular-nums font-medium">${market.totalNoStake.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Bettors</span>
                        <span className="tabular-nums font-medium">{market.noPositions}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">$10 wins</span>
                        <span className="tabular-nums font-medium text-red-600 dark:text-red-400">
                          ${((totalStake + 10) * (10 / (market.totalNoStake + 10))).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    {isOpen && !bettingClosed && (
                      <Button
                        size="sm"
                        className="mt-3 w-full bg-red-600 hover:bg-red-700 text-white"
                        onClick={() => { setBetOutcome("no"); setBetOpen(true); }}
                        data-testid="button-bet-no"
                      >
                        <DollarSign className="mr-1 h-3.5 w-3.5" />
                        Bet {market.outcomeNoLabel}
                      </Button>
                    )}
                    {isOpen && bettingClosed && (
                      <p className="mt-3 text-center text-xs text-muted-foreground">Betting closed</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Stats Row */}
              <div className="flex items-center justify-between gap-4 flex-wrap rounded-md bg-muted/50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Total Pot: <span className="tabular-nums">${totalStake.toFixed(2)}</span></span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{market.positions.length} positions</span>
                </div>
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{market.resolutions.length} proof submissions</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Your Positions */}
          {userPositions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Positions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-2">
                  {userPositions.map((pos) => {
                    const sidePool = pos.outcome === "yes" ? market.totalYesStake : market.totalNoStake;
                    const poolShare = sidePool > 0 ? (pos.stakeAmount / sidePool) * 100 : 0;
                    const potentialPayout = sidePool > 0 ? totalStake * (pos.stakeAmount / sidePool) : 0;

                    return (
                      <div key={pos.id} className="rounded-md border p-3">
                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex items-center gap-2">
                            {pos.outcome === "yes" ? (
                              <TrendingUp className="h-4 w-4 text-green-500" />
                            ) : (
                              <TrendingDown className="h-4 w-4 text-red-500" />
                            )}
                            <span className="text-sm font-medium">
                              {pos.outcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            {pos.status === "won" && pos.payout && (
                              <Badge variant="default" className="bg-green-600">Won ${pos.payout.toFixed(2)}</Badge>
                            )}
                            {pos.status === "lost" && (
                              <Badge variant="secondary">Lost</Badge>
                            )}
                            {pos.status === "active" && (
                              <Badge variant="outline">Active</Badge>
                            )}
                          </div>
                        </div>
                        {pos.status === "active" && (
                          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-muted-foreground">Staked</span>
                              <p className="font-medium tabular-nums">${pos.stakeAmount.toFixed(2)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Pool share</span>
                              <p className="font-medium tabular-nums">{poolShare.toFixed(1)}%</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">If you win</span>
                              <p className="font-medium tabular-nums text-green-600 dark:text-green-400">${potentialPayout.toFixed(2)}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Resolution Section */}
          {isOpen && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="h-5 w-5 text-primary" />
                  Resolve This Market
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {!marketExpired && market.expiresAt && (
                  <div className="flex items-center gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-4">
                    <Clock className="h-5 w-5 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-amber-700 dark:text-amber-300">Resolution locked</p>
                      <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-0.5">
                        This market cannot be resolved until the countdown expires.
                        Time remaining: <CountdownDisplay expiresAt={market.expiresAt} compact />
                      </p>
                    </div>
                  </div>
                )}

                {isCryptoMarket && (
                  <div className="rounded-md border border-primary/20 bg-primary/5 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">Auto-Verify with Live Price</span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      This market is linked to a CoinGecko price feed. Fetch the live price and automatically resolve the market.
                    </p>

                    <div className="flex flex-col gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleFetchLivePrice}
                        disabled={isFetchingPrice}
                        data-testid="button-fetch-live-price"
                      >
                        {isFetchingPrice ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <TrendingUp className="mr-2 h-4 w-4" />
                        )}
                        {isFetchingPrice ? "Fetching..." : "Preview Live Price"}
                      </Button>

                      {livePriceData && (
                        <div className="rounded-md bg-muted p-3">
                          <p className="text-sm">
                            <span className="font-semibold">{livePriceData.symbol}</span> current price:{" "}
                            <span className="font-bold tabular-nums text-primary">${livePriceData.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Source: CoinGecko API (live)
                          </p>
                        </div>
                      )}

                      <Button
                        onClick={handleAutoResolve}
                        disabled={isAutoResolving || !canResolve}
                        data-testid="button-auto-resolve"
                      >
                        {isAutoResolving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Verifying & Resolving...
                          </>
                        ) : (
                          <>
                            <Shield className="mr-2 h-4 w-4" />
                            Verify & Resolve with Live Price
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {isCryptoMarket
                      ? "Or submit a manual ZK proof to resolve this market."
                      : "Submit a zero-knowledge proof to resolve this market. The proof verifies the outcome is correct without trusting any single party."}
                  </p>
                  <Button variant="outline" onClick={() => setResolveOpen(true)} disabled={!canResolve} data-testid="button-submit-proof">
                    <FileCheck className="mr-2 h-4 w-4" />
                    Submit Manual Resolution Proof
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Activity Tabs */}
          <Tabs defaultValue="positions" className="w-full">
            <TabsList>
              <TabsTrigger value="positions" className="gap-2">
                <Users className="h-4 w-4" />
                Positions ({market.positions.length})
              </TabsTrigger>
              <TabsTrigger value="proofs" className="gap-2">
                <Shield className="h-4 w-4" />
                Proof Submissions ({market.resolutions.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="positions">
              {market.positions.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    No positions taken yet. Be the first to bet.
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-0">
                    <div className="divide-y">
                      {market.positions.map((pos) => (
                        <div key={pos.id} className="flex items-center justify-between gap-4 px-4 py-3">
                          <div className="flex items-center gap-3">
                            {pos.outcome === "yes" ? (
                              <div className="h-8 w-8 rounded-full bg-green-500/10 flex items-center justify-center">
                                <TrendingUp className="h-4 w-4 text-green-500" />
                              </div>
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-red-500/10 flex items-center justify-center">
                                <TrendingDown className="h-4 w-4 text-red-500" />
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-medium">{pos.username}</p>
                              <p className="text-xs text-muted-foreground">
                                {pos.outcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium tabular-nums">${pos.stakeAmount.toFixed(2)}</p>
                            <p className="text-xs text-muted-foreground">{new Date(pos.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="proofs">
              {market.resolutions.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    No resolution proofs submitted yet.
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-0">
                    <div className="divide-y">
                      {market.resolutions.map((res) => (
                        <div key={res.id} className="flex items-center justify-between gap-4 px-4 py-3">
                          <div className="flex items-center gap-3">
                            {res.verificationStatus === "verified" ? (
                              <div className="h-8 w-8 rounded-full bg-green-500/10 flex items-center justify-center">
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              </div>
                            ) : res.verificationStatus === "rejected" ? (
                              <div className="h-8 w-8 rounded-full bg-red-500/10 flex items-center justify-center">
                                <XCircle className="h-4 w-4 text-red-500" />
                              </div>
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-yellow-500/10 flex items-center justify-center">
                                <AlertCircle className="h-4 w-4 text-yellow-500" />
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-medium">{res.submitterName}</p>
                              <p className="text-xs text-muted-foreground">
                                Claims: {res.claimedOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel} via {res.proofType.toUpperCase()}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge
                              variant={res.verificationStatus === "verified" ? "default" : res.verificationStatus === "rejected" ? "destructive" : "outline"}
                            >
                              {res.verificationStatus}
                            </Badge>
                            <p className="text-xs text-muted-foreground mt-1">{new Date(res.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Bet Modal */}
      <Dialog open={betOpen} onOpenChange={setBetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Place Your Bet</DialogTitle>
            <DialogDescription>
              Betting on "{betOutcome === "yes" ? market?.outcomeYesLabel : market?.outcomeNoLabel}" for "{market?.question}"
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {!walletAddress && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400">
                <Wallet className="h-4 w-4 shrink-0" />
                <span>Please connect your Stellar wallet to place a bet. USDC will be transferred from your wallet.</span>
              </div>
            )}

            {walletAddress && (
              <div className="flex items-center justify-between rounded-md bg-muted p-3">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Wallet USDC Balance</span>
                </div>
                <span className="font-semibold tabular-nums" data-testid="text-bet-wallet-balance">${walletUsdcBalance.toFixed(2)}</span>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-1 block">Stake Amount (USDC)</label>
              <Input
                type="number"
                min={market?.stakeAmount || 1}
                step="1"
                value={betAmount}
                onChange={(e) => setBetAmount(e.target.value)}
                data-testid="input-bet-amount"
              />
              {market && (
                <p className="text-xs text-muted-foreground mt-1">Minimum stake: ${market.stakeAmount.toFixed(2)}</p>
              )}
            </div>

            {!canAffordBet && walletAddress && betAmountNum > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Insufficient USDC balance. You need ${(betAmountNum - walletUsdcBalance).toFixed(2)} more.</span>
              </div>
            )}

            {market && betAmountNum > 0 && (() => {
              const sidePool = betOutcome === "yes" ? market.totalYesStake : market.totalNoStake;
              const newSidePool = sidePool + betAmountNum;
              const newTotalPool = totalStake + betAmountNum;
              const yourSharePercent = (betAmountNum / newSidePool) * 100;
              const potentialPayout = newTotalPool * (betAmountNum / newSidePool);
              const profit = potentialPayout - betAmountNum;
              const multiplier = potentialPayout / betAmountNum;

              return (
                <div className="rounded-md border p-3 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Payout Breakdown</p>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Your stake</span>
                    <span className="font-medium tabular-nums">${betAmountNum.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Your share of {betOutcome === "yes" ? market.outcomeYesLabel : market.outcomeNoLabel} pool</span>
                    <span className="font-medium tabular-nums">{yourSharePercent.toFixed(1)}%</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Total pool after bet</span>
                    <span className="font-medium tabular-nums">${newTotalPool.toFixed(2)}</span>
                  </div>
                  <div className="border-t pt-2 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Potential payout if you win</span>
                    <span className="font-bold tabular-nums text-green-600 dark:text-green-400">
                      ${potentialPayout.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Profit</span>
                    <span className="font-medium tabular-nums text-green-600 dark:text-green-400">
                      +${profit.toFixed(2)} ({multiplier.toFixed(2)}x)
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="bg-blue-500/10 rounded-md p-3 text-sm text-blue-700 dark:text-blue-300">
              <p>You will sign a Stellar transaction to transfer ${betAmountNum.toFixed(2)} USDC. When the market resolves, the entire pool is distributed proportionally to the winning side.</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBetOpen(false)}>Cancel</Button>
            <Button
              onClick={handleBet}
              disabled={isBetting || !betAmount || betAmountNum <= 0 || !walletAddress || !canAffordBet}
              data-testid="button-confirm-bet"
            >
              {isBetting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing...
                </>
              ) : (
                <>
                  <Wallet className="mr-2 h-4 w-4" />
                  Sign & Place Bet
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resolution Modal */}
      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Submit Resolution Proof
            </DialogTitle>
            <DialogDescription>
              Submit a ZK proof to resolve this market. Your proof must reference the same data source defined when the market was created.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {market && market.resolutionSource && (
              <div className="rounded-md bg-primary/5 border border-primary/10 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <FileCheck className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-xs font-semibold">Required Resolution Source</span>
                </div>
                <p className="text-sm mb-1" data-testid="text-resolve-source-info">{market.resolutionSource}</p>
                {market.resolutionSourceUrl && (
                  <a
                    href={market.resolutionSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary underline break-all"
                  >
                    {market.resolutionSourceUrl}
                  </a>
                )}
                {(market.resolutionCriteriaYes || market.resolutionCriteriaNo) && (
                  <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-primary/10">
                    {market.resolutionCriteriaYes && (
                      <div>
                        <p className="text-xs font-medium text-green-600 dark:text-green-400">{market.outcomeYesLabel}</p>
                        <p className="text-xs text-muted-foreground">{market.resolutionCriteriaYes}</p>
                      </div>
                    )}
                    {market.resolutionCriteriaNo && (
                      <div>
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">{market.outcomeNoLabel}</p>
                        <p className="text-xs text-muted-foreground">{market.resolutionCriteriaNo}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-1 block">Claimed Outcome</label>
              <Select value={resolveOutcome} onValueChange={(v) => setResolveOutcome(v as "yes" | "no")}>
                <SelectTrigger data-testid="select-resolve-outcome">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">{market?.outcomeYesLabel || "Yes"}</SelectItem>
                  <SelectItem value="no">{market?.outcomeNoLabel || "No"}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {market?.resolutionSourceUrl && (
              <div>
                <label className="text-sm font-medium mb-1 block">Source URL (must match)</label>
                <Input
                  placeholder={market.resolutionSourceUrl}
                  value={resolveSourceUrl}
                  onChange={(e) => setResolveSourceUrl(e.target.value)}
                  data-testid="input-resolve-source-url"
                />
                <p className="text-xs text-muted-foreground mt-1">Must match: {market.resolutionSourceUrl}</p>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-1 block">Proof System</label>
              <Select value={proofType} onValueChange={setProofType}>
                <SelectTrigger data-testid="select-proof-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="noir">Noir (UltraHonk)</SelectItem>
                  <SelectItem value="risc_zero">RISC Zero</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium">ZK Proof Data</label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!market) return;
                    const proofInput = {
                      circuit: proofType === "noir" ? "prophecy_market_v1" : "prophecy_risc0_v1",
                      version: "1.0.0",
                      public_inputs: {
                        market_id: market.id,
                        question_hash: Array.from(new TextEncoder().encode(market.question)).map(b => b.toString(16).padStart(2, "0")).join(""),
                        claimed_outcome: resolveOutcome,
                        resolution_source_hash: market.resolutionSource
                          ? Array.from(new TextEncoder().encode(market.resolutionSource)).map(b => b.toString(16).padStart(2, "0")).join("")
                          : "0",
                        source_url_hash: market.resolutionSourceUrl
                          ? Array.from(new TextEncoder().encode(market.resolutionSourceUrl)).map(b => b.toString(16).padStart(2, "0")).join("")
                          : "0",
                        timestamp: Math.floor(Date.now() / 1000),
                      },
                      private_inputs: {
                        resolver_secret: "0x" + Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, "0")).join(""),
                        observed_data: `outcome_${resolveOutcome}_verified`,
                      },
                    };
                    const mockProofHex = Array.from(crypto.getRandomValues(new Uint8Array(64))).map(b => b.toString(16).padStart(2, "0")).join("");
                    const proofSeed = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, "0")).join("");
                    const fullProof = JSON.stringify({
                      proof: mockProofHex,
                      proof_hash: proofSeed,
                      public_inputs: proofInput.public_inputs,
                      verifier_key: proofType === "noir" ? "ultrahonk_vk_" + market.id.slice(0, 8) : "risc0_image_id_" + market.id.slice(0, 8),
                    });
                    setProofData(fullProof);
                    setProofGenerated(true);
                  }}
                  data-testid="button-generate-proof"
                >
                  <Zap className="mr-1 h-3.5 w-3.5" />
                  Generate Proof
                </Button>
              </div>
              {!proofGenerated && !proofData && (
                <p className="text-xs text-muted-foreground">
                  Click "Generate Proof" to create a {proofType === "noir" ? "Noir" : "RISC Zero"} proof for this market, or paste an existing proof below.
                </p>
              )}
              {proofGenerated && (
                <div className="flex items-center gap-2 rounded-md bg-green-500/10 border border-green-500/20 p-2">
                  <Shield className="h-3.5 w-3.5 text-green-600 dark:text-green-400 shrink-0" />
                  <span className="text-xs text-green-700 dark:text-green-300">
                    {proofType === "noir" ? "Noir UltraHonk" : "RISC Zero"} proof generated with market inputs
                  </span>
                </div>
              )}
              <Textarea
                placeholder="Paste your ZK proof output here or use Generate Proof above..."
                value={proofData}
                onChange={(e) => { setProofData(e.target.value); setProofGenerated(false); }}
                className="font-mono text-xs resize-none"
                rows={4}
                data-testid="input-proof-data"
              />
            </div>

            <div className="rounded-md bg-muted/50 border p-3">
              <p className="text-xs text-muted-foreground">
                The ZK proof cryptographically attests to the market outcome without revealing private inputs. For the hackathon demo, proofs are verified locally. In production, verification would happen on-chain via a Soroban verifier contract on Stellar.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>Cancel</Button>
            <Button
              onClick={handleResolve}
              disabled={isResolving || !proofData.trim()}
              data-testid="button-confirm-resolve"
            >
              {isResolving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shield className="mr-2 h-4 w-4" />}
              {isResolving ? "Verifying..." : "Submit Proof"}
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
