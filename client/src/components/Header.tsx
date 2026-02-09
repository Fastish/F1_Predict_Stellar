import { Wallet, TrendingUp, Menu, Plus, Loader2, Briefcase, Zap, BookOpen, LogOut } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "./ThemeToggle";
import { useWallet } from "@/context/WalletContext";
import { useMarket } from "@/context/MarketContext";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DepositModal } from "./DepositModal";

interface USDCBalanceResponse {
  address: string;
  balance: string;
  asset: string;
}

export function Header() {
  const { walletAddress, isConnecting, connectWallet, disconnectWallet } = useWallet();
  const { userId } = useMarket();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const { toast } = useToast();
  const linkedWalletRef = useRef<string | null>(null);

  const { data: usdcBalance, isLoading: isLoadingBalance } = useQuery<USDCBalanceResponse>({
    queryKey: ["/api/stellar/balance", walletAddress],
    enabled: !!walletAddress,
  });

  const [location] = useLocation();

  useEffect(() => {
    if (walletAddress && userId && linkedWalletRef.current !== walletAddress) {
      fetch(`/api/users/${userId}/link-wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress }),
      }).then(async (res) => {
        if (res.ok) {
          linkedWalletRef.current = walletAddress;
        } else {
          const data = await res.json().catch(() => ({}));
          console.error("Failed to link wallet:", data.error);
          toast({
            title: "Wallet Link Issue",
            description: data.error || "Could not link wallet to your account. Betting may not work until resolved.",
            variant: "destructive",
          });
        }
      }).catch((err) => {
        console.error("Failed to link wallet to user:", err);
      });
    }
  }, [walletAddress, userId, toast]);

  const handleConnectClick = async () => {
    if (walletAddress) {
      setDepositOpen(true);
      return;
    }
    const success = await connectWallet();
    if (success) {
      toast({
        title: "Wallet Connected",
        description: "Your Stellar wallet has been connected successfully.",
      });
    }
  };

  const handleDisconnect = () => {
    disconnectWallet();
    toast({
      title: "Wallet Disconnected",
      description: "Your Stellar wallet has been disconnected.",
    });
  };

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-6">
          <Link href="/">
            <div className="flex items-center gap-2 hover-elevate cursor-pointer rounded-md px-2 py-1" data-testid="link-home">
              <TrendingUp className="h-6 w-6 text-primary" />
              <span className="text-lg font-bold" data-testid="text-logo">Prophecy</span>
            </div>
          </Link>
          
          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/positions">
              <Button
                variant={location === "/positions" ? "secondary" : "ghost"}
                size="sm"
                data-testid="button-nav-positions"
              >
                <Briefcase className="mr-1 h-4 w-4" />
                Positions
              </Button>
            </Link>
            <Link href="/props">
              <Button
                variant={location === "/props" || location.startsWith("/props/") ? "secondary" : "ghost"}
                size="sm"
                data-testid="button-nav-props"
              >
                <Zap className="mr-1 h-4 w-4" />
                Prop Markets
              </Button>
            </Link>
            <Link href="/docs">
              <Button
                variant={location === "/docs" ? "secondary" : "ghost"}
                size="sm"
                data-testid="button-nav-docs"
              >
                <BookOpen className="mr-1 h-4 w-4" />
                Docs
              </Button>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {walletAddress && (
            <>
              <Badge variant="outline" className="gap-1 px-3 py-1.5">
                {isLoadingBalance ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Wallet className="h-3.5 w-3.5" />
                    <span className="text-xs text-muted-foreground">USDC:</span>
                    <span className="font-semibold tabular-nums" data-testid="text-usdc-balance">
                      ${parseFloat(usdcBalance?.balance || "0").toFixed(2)}
                    </span>
                  </>
                )}
              </Badge>

              <Badge variant="secondary" className="font-mono text-xs gap-1">
                {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                <button
                  onClick={handleDisconnect}
                  className="ml-1 opacity-70 hover:opacity-100"
                  data-testid="button-disconnect-wallet"
                >
                  <LogOut className="h-3 w-3" />
                </button>
              </Badge>
            </>
          )}
          
          <Button 
            size="sm" 
            variant="outline"
            onClick={handleConnectClick}
            disabled={isConnecting}
            data-testid="button-connect-wallet"
          >
            {isConnecting ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-1" />
            )}
            {walletAddress ? "Add Funds" : "Connect Wallet"}
          </Button>
          
          <ThemeToggle />
          
          <DepositModal open={depositOpen} onOpenChange={setDepositOpen} />

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button size="icon" variant="ghost" className="md:hidden" data-testid="button-mobile-menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <nav className="mt-8 flex flex-col gap-2">
                <Link href="/positions">
                  <Button
                    variant={location === "/positions" ? "secondary" : "ghost"}
                    className="justify-start w-full"
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid="button-mobile-nav-positions"
                  >
                    <Briefcase className="mr-2 h-4 w-4" />
                    Positions
                  </Button>
                </Link>
                <Link href="/props">
                  <Button
                    variant={location === "/props" || location.startsWith("/props/") ? "secondary" : "ghost"}
                    className="justify-start w-full"
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid="button-mobile-nav-props"
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Prop Markets
                  </Button>
                </Link>
                <Link href="/docs">
                  <Button
                    variant={location === "/docs" ? "secondary" : "ghost"}
                    className="justify-start w-full"
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid="button-mobile-nav-docs"
                  >
                    <BookOpen className="mr-2 h-4 w-4" />
                    Docs
                  </Button>
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
