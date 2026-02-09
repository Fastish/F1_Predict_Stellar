import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useWallet } from "@/context/WalletContext";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShieldAlert, Wallet, Lock, Trash2, Search, DollarSign, Users, Clock, Zap, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface PropMarketAdmin {
  id: string;
  question: string;
  description: string | null;
  category: string;
  status: string;
  totalYesStake: number;
  totalNoStake: number;
  yesPositions: number;
  noPositions: number;
  resolvedOutcome: string | null;
  createdAt: string;
  expiresAt: string | null;
  creatorName: string;
  positionCount: number;
  resolutionCount: number;
  yesOdds: number;
  noOdds: number;
}

export default function Admin() {
  const { walletAddress, connectWallet, isConnecting } = useWallet();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<PropMarketAdmin | null>(null);

  const { data: adminCheck, isLoading: checkingAdmin } = useQuery<{ isAdmin: boolean }>({
    queryKey: walletAddress ? [`/api/admin/check/${walletAddress}`] : ["admin-check-disabled"],
    enabled: !!walletAddress,
  });

  const { data: markets = [], isLoading: loadingMarkets } = useQuery<PropMarketAdmin[]>({
    queryKey: ["/api/props"],
    enabled: adminCheck?.isAdmin === true,
  });

  const deleteMutation = useMutation({
    mutationFn: async (marketId: string) => {
      await apiRequest("DELETE", `/api/admin/props/${marketId}`, undefined, {
        "x-wallet-address": walletAddress || "",
      });
    },
    onSuccess: (_data, marketId) => {
      queryClient.invalidateQueries({ queryKey: ["/api/props"] });
      toast({ title: "Market Removed", description: `Market has been permanently deleted.` });
      setDeleteTarget(null);
    },
    onError: (error: any) => {
      toast({ title: "Delete Failed", description: error.message || "Could not delete market.", variant: "destructive" });
    },
  });

  const isAdmin = adminCheck?.isAdmin ?? false;

  if (!walletAddress) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center py-20">
          <Card className="max-w-md w-full mx-4">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 p-3 rounded-full bg-muted">
                <Wallet className="h-8 w-8 text-muted-foreground" />
              </div>
              <CardTitle>Connect Wallet to Access Admin</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-center text-muted-foreground">
                Connect your Stellar wallet to access the admin panel.
                Only authorized wallet addresses can view this page.
              </p>
              <Button
                onClick={connectWallet}
                disabled={isConnecting}
                className="w-full"
                data-testid="button-connect-admin"
              >
                {isConnecting ? "Connecting..." : "Connect Wallet"}
              </Button>
              <div className="text-center">
                <Link href="/props">
                  <span className="text-sm text-muted-foreground hover:text-foreground cursor-pointer">
                    Back to Markets
                  </span>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (checkingAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center py-20">
          <div className="text-muted-foreground">Verifying admin access...</div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center py-20">
          <Card className="max-w-md w-full mx-4">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 p-3 rounded-full bg-destructive/10">
                <Lock className="h-8 w-8 text-destructive" />
              </div>
              <CardTitle>Access Denied</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-center text-muted-foreground">
                Your wallet address is not authorized to access the admin panel.
              </p>
              <div className="bg-muted p-3 rounded-md">
                <p className="text-xs text-muted-foreground break-all font-mono">
                  {walletAddress}
                </p>
              </div>
              <div className="text-center">
                <Link href="/props">
                  <span className="text-sm text-muted-foreground hover:text-foreground cursor-pointer">
                    Back to Markets
                  </span>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const filteredMarkets = markets.filter((m) => {
    const matchesSearch =
      !searchQuery ||
      m.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPot = markets.reduce((sum, m) => sum + m.totalYesStake + m.totalNoStake, 0);
  const openCount = markets.filter((m) => m.status === "open").length;
  const resolvedCount = markets.filter((m) => m.status === "resolved").length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="py-8">
        <div className="mx-auto max-w-5xl px-4">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-md bg-primary/10">
              <ShieldAlert className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold" data-testid="text-admin-title">Admin Panel</h1>
              <p className="text-sm text-muted-foreground">
                Manage prediction markets
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-2xl font-bold tabular-nums" data-testid="text-admin-total-markets">{markets.length}</p>
                    <p className="text-xs text-muted-foreground">Total Markets</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-green-500" />
                  <div>
                    <p className="text-2xl font-bold tabular-nums" data-testid="text-admin-total-pot">${totalPot.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">Total Value Locked</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <Badge variant="secondary" className="text-xs">{openCount} open</Badge>
                    <Badge variant="outline" className="text-xs">{resolvedCount} resolved</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search markets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-admin-search"
              />
            </div>
            <div className="flex gap-2">
              {["all", "open", "resolved"].map((s) => (
                <Button
                  key={s}
                  variant={statusFilter === s ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(s)}
                  data-testid={`button-filter-${s}`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </Button>
              ))}
            </div>
          </div>

          {loadingMarkets ? (
            <div className="text-center py-12 text-muted-foreground">Loading markets...</div>
          ) : filteredMarkets.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">No markets found</div>
          ) : (
            <div className="space-y-3">
              {filteredMarkets.map((market) => {
                const totalStake = market.totalYesStake + market.totalNoStake;
                return (
                  <Card key={market.id} data-testid={`card-admin-market-${market.id}`}>
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={market.status === "open" ? "default" : "secondary"} className="text-xs">
                              {market.status}
                            </Badge>
                            <Badge variant="outline" className="text-xs">{market.category}</Badge>
                            {market.expiresAt ? (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {new Date(market.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Zap className="h-3 w-3" />
                                Event-based
                              </span>
                            )}
                          </div>

                          <Link href={`/props/${market.id}`}>
                            <p className="font-medium text-sm leading-snug hover:underline cursor-pointer truncate" data-testid={`text-admin-question-${market.id}`}>
                              {market.question}
                            </p>
                          </Link>

                          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />
                              <span className="tabular-nums">${totalStake.toFixed(2)} pot</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              <span className="tabular-nums">{market.positionCount} positions</span>
                            </span>
                            <span>by {market.creatorName}</span>
                            <span>{new Date(market.createdAt).toLocaleDateString()}</span>
                            {market.resolvedOutcome && (
                              <Badge variant="outline" className="text-xs">
                                Outcome: {market.resolvedOutcome}
                              </Badge>
                            )}
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive shrink-0"
                          onClick={() => setDeleteTarget(market)}
                          data-testid={`button-delete-market-${market.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Market</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this market, including all positions and resolutions.
              {deleteTarget && (deleteTarget.totalYesStake + deleteTarget.totalNoStake) > 0 && (
                <span className="block mt-2 font-medium text-destructive">
                  Warning: This market has ${(deleteTarget.totalYesStake + deleteTarget.totalNoStake).toFixed(2)} in staked funds.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteTarget && (
            <div className="rounded-md bg-muted p-3">
              <p className="text-sm font-medium">{deleteTarget.question}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {deleteTarget.positionCount} positions &middot; ${(deleteTarget.totalYesStake + deleteTarget.totalNoStake).toFixed(2)} total pot
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Market"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
