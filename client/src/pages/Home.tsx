import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { HowItWorks } from "@/components/HowItWorks";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <HeroSection />
      <HowItWorks />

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
