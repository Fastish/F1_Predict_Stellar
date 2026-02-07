import { Header } from "@/components/Header";
import { PortfolioSection } from "@/components/PortfolioSection";

export default function Positions() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PortfolioSection />
      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground">
          <p>Prophecy Markets - ZK Prediction Markets on Stellar</p>
          <p className="mt-1">
            Powered by zero-knowledge proofs for trustless market resolution on Stellar testnet.
          </p>
        </div>
      </footer>
    </div>
  );
}
