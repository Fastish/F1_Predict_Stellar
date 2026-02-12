import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react";

interface WalletContextType {
  walletAddress: string | null;
  isConnecting: boolean;
  isKitReady: boolean;
  connectWallet: () => Promise<boolean>;
  disconnectWallet: () => void;
  signTransaction: (xdr: string, opts?: { networkPassphrase?: string }) => Promise<{ signedTxXdr: string }>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

async function connectFreighterDirect(): Promise<string | null> {
  try {
    const freighterApi = await import("@stellar/freighter-api");
    const connResult = await freighterApi.isConnected();
    const isInstalled = !connResult.error;

    const extensionDetected = !!(
      (window as any).freighterApi ||
      ((window as any).stellar && (window as any).stellar.isFreighter)
    );

    if (!isInstalled && !extensionDetected) {
      return null;
    }

    const accessResult = await freighterApi.requestAccess();
    if (accessResult.error) {
      console.error("Freighter access denied:", accessResult.error);
      return null;
    }

    const addrResult = await freighterApi.getAddress();
    if (addrResult.error || !addrResult.address) {
      console.error("Freighter getAddress failed:", addrResult.error);
      return null;
    }

    return addrResult.address;
  } catch (e) {
    console.error("Freighter direct connection error:", e);
    return null;
  }
}

let kitInstance: any = null;
let kitInitialized = false;

async function initKit() {
  if (kitInitialized) return;

  if (document.readyState !== "complete") {
    await new Promise<void>((resolve) => {
      window.addEventListener("load", () => resolve(), { once: true });
      setTimeout(resolve, 3000);
    });
  }

  await new Promise((r) => setTimeout(r, 500));

  try {
    const { StellarWalletsKit } = await import("@creit-tech/stellar-wallets-kit");
    const { FreighterModule: BuiltInFreighterModule } = await import("@creit-tech/stellar-wallets-kit/modules/freighter");
    const { AlbedoModule } = await import("@creit-tech/stellar-wallets-kit/modules/albedo");
    const { xBullModule } = await import("@creit-tech/stellar-wallets-kit/modules/xbull");
    const { LobstrModule } = await import("@creit-tech/stellar-wallets-kit/modules/lobstr");
    const { RabetModule } = await import("@creit-tech/stellar-wallets-kit/modules/rabet");
    const { HanaModule } = await import("@creit-tech/stellar-wallets-kit/modules/hana");
    const { KleverModule } = await import("@creit-tech/stellar-wallets-kit/modules/klever");

    class PatchedFreighterModule extends BuiltInFreighterModule {
      async isAvailable(): Promise<boolean> {
        const parentResult = await super.isAvailable();
        if (parentResult) return true;

        const detectExtension = () =>
          !!(
            (window as any).freighterApi ||
            ((window as any).stellar && (window as any).stellar.isFreighter)
          );

        if (detectExtension()) return true;

        for (let i = 0; i < 10; i++) {
          await new Promise((r) => setTimeout(r, 200));
          if (detectExtension()) return true;
        }

        try {
          const freighterApi = await import("@stellar/freighter-api");
          const result = await freighterApi.isConnected();
          if (!result.error) return true;
        } catch {}

        return false;
      }
    }

    const modules: any[] = [
      new PatchedFreighterModule(),
      new xBullModule(),
      new AlbedoModule(),
      new LobstrModule(),
      new RabetModule(),
      new HanaModule(),
      new KleverModule(),
    ];

    try {
      const { WalletConnectModule, WalletConnectTargetChain } = await import("@creit-tech/stellar-wallets-kit/modules/wallet-connect");
      modules.push(
        new WalletConnectModule({
          projectId: "b90c8e1854dc09ab13bb939040c38dc0",
          metadata: {
            name: "Prophecy Markets",
            description: "ZK Prediction Markets on Stellar",
            url: window.location.origin,
            icons: [],
          },
          allowedChains: [WalletConnectTargetChain.TESTNET],
        })
      );
    } catch (e) {
      console.warn("WalletConnect module failed to load:", e);
    }

    StellarWalletsKit.init({
      modules,
      network: "TESTNET" as any,
      authModal: {
        showInstallLabel: true,
      },
    });
    kitInstance = StellarWalletsKit;
    kitInitialized = true;
  } catch (e) {
    console.error("Failed to init wallet kit:", e);
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isKitReady, setIsKitReady] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const initialize = async () => {
      try {
        await initKit();
        setIsKitReady(true);

        if (kitInstance) {
          const { KitEventType } = await import("@creit-tech/stellar-wallets-kit");
          unsubscribeRef.current = kitInstance.on(KitEventType.STATE_UPDATED, (event: any) => {
            if (event.payload.address) {
              setWalletAddress(event.payload.address);
              localStorage.setItem("stellar_wallet_address", event.payload.address);
            } else {
              setWalletAddress(null);
              localStorage.removeItem("stellar_wallet_address");
            }
          });
        }

        const savedAddress = localStorage.getItem("stellar_wallet_address");
        if (savedAddress) {
          setWalletAddress(savedAddress);
        }
      } catch (e) {
        console.error("Wallet initialization error:", e);
        setIsKitReady(true);
      }
    };

    initialize();

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, []);

  const connectWallet = useCallback(async (): Promise<boolean> => {
    setIsConnecting(true);
    try {
      const freighterReady = !!(
        (window as any).freighterApi ||
        ((window as any).stellar && (window as any).stellar.isFreighter)
      );

      if (freighterReady && !kitInstance) {
        const address = await connectFreighterDirect();
        if (address) {
          setWalletAddress(address);
          localStorage.setItem("stellar_wallet_address", address);
          return true;
        }
      }

      if (kitInstance) {
        const { address } = await kitInstance.authModal();
        if (address) {
          setWalletAddress(address);
          localStorage.setItem("stellar_wallet_address", address);
          return true;
        }
        return false;
      }

      const address = await connectFreighterDirect();
      if (address) {
        setWalletAddress(address);
        localStorage.setItem("stellar_wallet_address", address);
        return true;
      }
      return false;
    } catch (e: any) {
      if (e?.code === -1 && e?.message?.includes("closed")) {
        return false;
      }
      console.error("Wallet connection error:", e);

      try {
        const address = await connectFreighterDirect();
        if (address) {
          setWalletAddress(address);
          localStorage.setItem("stellar_wallet_address", address);
          return true;
        }
      } catch (fallbackErr) {
        console.error("Freighter fallback also failed:", fallbackErr);
      }
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    if (kitInstance) {
      try { kitInstance.disconnect(); } catch {}
    }
    setWalletAddress(null);
    localStorage.removeItem("stellar_wallet_address");
  }, []);

  const signTransaction = useCallback(async (xdr: string, opts?: { networkPassphrase?: string }): Promise<{ signedTxXdr: string }> => {
    if (!kitInstance) {
      throw new Error("Wallet Kit not initialized");
    }
    const result = await kitInstance.signTransaction(xdr, {
      networkPassphrase: opts?.networkPassphrase,
      address: walletAddress || undefined,
    });
    return { signedTxXdr: result.signedTxXdr };
  }, [walletAddress]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        isConnecting,
        isKitReady,
        connectWallet,
        disconnectWallet,
        signTransaction,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
}
