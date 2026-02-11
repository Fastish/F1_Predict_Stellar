import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { useLocation } from "wouter";
import {
  ArrowLeft,
  FileCheck,
  Clock,
  Zap,
  CalendarClock,
  AlertCircle,
  Wallet,
} from "lucide-react";

type ResolutionType = "time-bound" | "event-based";

export default function CreatePropMarket() {
  const { toast } = useToast();
  const { walletAddress } = useWallet();
  const { userId } = useMarket();
  const [, navigate] = useLocation();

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

  const [resolutionType, setResolutionType] = useState<ResolutionType>("event-based");
  const [resolutionDateTime, setResolutionDateTime] = useState("");

  const { data: user } = useQuery<{ id: string; username: string; balance: number }>({
    queryKey: ["/api/users", userId],
    enabled: !!userId,
  });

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
    if (resolutionType === "time-bound" && !resolutionDateTime) {
      toast({ title: "Error", description: "Please select when this market becomes eligible for resolution", variant: "destructive" });
      return;
    }
    if (resolutionType === "time-bound" && resolutionDateTime) {
      const selectedTime = new Date(resolutionDateTime);
      if (selectedTime <= new Date()) {
        toast({ title: "Error", description: "Resolution time must be in the future", variant: "destructive" });
        return;
      }
    }

    setIsCreating(true);
    try {
      const body: Record<string, unknown> = {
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
      };

      if (resolutionType === "time-bound" && resolutionDateTime) {
        body.expiresAt = new Date(resolutionDateTime).toISOString();
      }

      await apiRequest("POST", "/api/props", body);

      queryClient.invalidateQueries({ queryKey: ["/api/props"] });
      toast({ title: "Market Created", description: "Your prediction market is now open for trading." });
      navigate("/props");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create market", variant: "destructive" });
    } finally {
      setIsCreating(false);
    }
  };

  if (!walletAddress) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-2xl px-4 py-16">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
              <Wallet className="h-12 w-12 text-muted-foreground/50" />
              <h2 className="text-xl font-semibold">Wallet Required</h2>
              <p className="text-muted-foreground text-center max-w-md">
                Connect your Stellar wallet to create a prediction market. Use the "Connect Wallet" button in the header.
              </p>
              <Button variant="outline" onClick={() => navigate("/props")} data-testid="button-back-to-markets">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Markets
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const canSubmit = question.length >= 10
    && resolutionSource.length >= 10
    && resolutionCriteriaYes.length >= 5
    && resolutionCriteriaNo.length >= 5
    && (resolutionType === "event-based" || (resolutionType === "time-bound" && !!resolutionDateTime));

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6">
          <Button variant="ghost" size="sm" onClick={() => navigate("/props")} data-testid="button-back-to-markets">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Markets
          </Button>
        </div>

        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5 backdrop-blur-sm">
            <Zap className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">New Market</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl" data-testid="text-create-title">
            Create Prediction Market
          </h1>
          <p className="text-muted-foreground mt-2">
            Define a binary outcome question. Anyone can take a position, and the market is resolved with a ZK proof.
          </p>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardContent className="flex flex-col gap-4 p-6">
              <h2 className="text-lg font-semibold">Market Details</h2>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Question</label>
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
                <label className="text-sm font-medium mb-1.5 block">Description (optional)</label>
                <Textarea
                  placeholder="Additional context about how this market should be resolved..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="resize-none"
                  data-testid="input-market-description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Outcome A Label</label>
                  <Input
                    placeholder="Yes"
                    value={yesLabel}
                    onChange={(e) => setYesLabel(e.target.value)}
                    data-testid="input-yes-label"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Outcome B Label</label>
                  <Input
                    placeholder="No"
                    value={noLabel}
                    onChange={(e) => setNoLabel(e.target.value)}
                    data-testid="input-no-label"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Category</label>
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
                  <label className="text-sm font-medium mb-1.5 block">Min Stake ($)</label>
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
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-4 p-6">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Resolution Timing</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Choose when this market becomes eligible for resolution.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setResolutionType("event-based")}
                  className={`flex flex-col gap-2 rounded-md border p-4 text-left transition-colors ${
                    resolutionType === "event-based"
                      ? "border-primary bg-primary/5"
                      : "border-border hover-elevate"
                  }`}
                  data-testid="button-resolution-event"
                >
                  <div className="flex items-center gap-2">
                    <Zap className={`h-4 w-4 ${resolutionType === "event-based" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-sm font-semibold">Event-Based</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Resolves when the event occurs. No specific time required.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setResolutionType("time-bound")}
                  className={`flex flex-col gap-2 rounded-md border p-4 text-left transition-colors ${
                    resolutionType === "time-bound"
                      ? "border-primary bg-primary/5"
                      : "border-border hover-elevate"
                  }`}
                  data-testid="button-resolution-time"
                >
                  <div className="flex items-center gap-2">
                    <Clock className={`h-4 w-4 ${resolutionType === "time-bound" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-sm font-semibold">Time-Bound</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Resolves at a specific date and time you choose.
                  </p>
                </button>
              </div>

              {resolutionType === "time-bound" && (
                <div className="rounded-md border border-primary/20 bg-primary/5 p-4">
                  <label className="text-sm font-medium mb-1.5 block">Resolution Date & Time</label>
                  <div className="flex flex-wrap gap-2 mb-2">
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
                          data-testid={`button-preset-${preset.label.replace(/\s/g, "-")}`}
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
                    data-testid="input-resolution-datetime"
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Pick a quick preset above, or choose a custom date and time.
                  </p>
                  {resolutionDateTime && (
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      <span className="text-muted-foreground">
                        Eligible for resolution: <span className="font-medium text-foreground">{new Date(resolutionDateTime).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-4 p-6">
              <div className="flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Resolution Source</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Define the data source and criteria that will determine the outcome. Resolvers must reference this source when submitting proof.
              </p>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Data Source</label>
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
                <label className="text-sm font-medium mb-1.5 block">Source URL (optional)</label>
                <Input
                  placeholder="https://www.coingecko.com/en/coins/bitcoin"
                  value={resolutionSourceUrl}
                  onChange={(e) => setResolutionSourceUrl(e.target.value)}
                  data-testid="input-resolution-source-url"
                />
                <p className="text-xs text-muted-foreground mt-1">Link to the exact data source. Resolvers must reference this same source.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">What counts as "{yesLabel || "Yes"}"?</label>
                  <Textarea
                    placeholder="e.g. BTC price is above $100,000"
                    value={resolutionCriteriaYes}
                    onChange={(e) => setResolutionCriteriaYes(e.target.value)}
                    className="resize-none text-sm"
                    data-testid="input-criteria-yes"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">What counts as "{noLabel || "No"}"?</label>
                  <Textarea
                    placeholder="e.g. BTC price is at or below $100,000"
                    value={resolutionCriteriaNo}
                    onChange={(e) => setResolutionCriteriaNo(e.target.value)}
                    className="resize-none text-sm"
                    data-testid="input-criteria-no"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {!canSubmit && (
            <div className="flex items-start gap-2 text-sm text-muted-foreground rounded-md border p-3">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                Fill in all required fields: question (10+ chars), resolution source (10+ chars), outcome criteria for both sides (5+ chars each)
                {resolutionType === "time-bound" && ", and a resolution date/time"}.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => navigate("/props")} data-testid="button-cancel-create">
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isCreating || !canSubmit}
              data-testid="button-submit-market"
            >
              {isCreating ? "Creating..." : "Create Market"}
            </Button>
          </div>
        </div>
      </div>

      <footer className="border-t py-8 mt-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground">
          <p>Prophecy Markets - ZK Prediction Markets on Stellar</p>
          <p className="mt-1">Powered by zero-knowledge proofs for trustless market resolution on Stellar testnet.</p>
        </div>
      </footer>
    </div>
  );
}
