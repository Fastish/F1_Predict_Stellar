import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react";

interface WalletContextType {
  walletAddress: string | null;
  isWalletAvailable: boolean | null;
  isFreighterInstalled: boolean | null;
  isConnecting: boolean;
  isKitReady: boolean;
  connectWallet: () => Promise<boolean>;
  disconnectWallet: () => void;
  signTransaction: (xdr: string, opts?: { networkPassphrase?: string }) => Promise<{ signedTxXdr: string }>;
  openWalletModal: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

function detectFreighterExtension(): boolean {
  return !!(
    (window as any).freighterApi ||
    ((window as any).stellar && (window as any).stellar.isFreighter)
  );
}

async function connectFreighterDirect(): Promise<string | null> {
  try {
    const freighterApi = await import("@stellar/freighter-api");

    const connResult = await freighterApi.isConnected();
    const isInstalled = !connResult.error;

    if (!isInstalled && !detectFreighterExtension()) {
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

async function signWithFreighter(xdr: string, opts?: { networkPassphrase?: string }): Promise<{ signedTxXdr: string }> {
  const freighterApi = await import("@stellar/freighter-api");
  const result = await freighterApi.signTransaction(xdr, {
    networkPassphrase: opts?.networkPassphrase,
  });
  if (result.error) {
    throw new Error(result.error);
  }
  return { signedTxXdr: result.signedTxXdr };
}

let kitInstance: any = null;
let kitInitialized = false;

async function initKit() {
  if (kitInitialized) return;
  try {
    const { StellarWalletsKit } = await import("@creit-tech/stellar-wallets-kit");
    const { defaultModules } = await import("@creit-tech/stellar-wallets-kit/modules/utils");
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: "TESTNET" as any,
    });
    kitInstance = StellarWalletsKit;
    kitInitialized = true;
  } catch (e) {
    console.error("Failed to init wallet kit:", e);
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isWalletAvailable, setIsWalletAvailable] = useState<boolean | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isKitReady, setIsKitReady] = useState(false);
  const [useDirectFreighter, setUseDirectFreighter] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const initialize = async () => {
      try {
        await initKit();
        setIsKitReady(true);

        if (kitInstance) {
          const wallets = await kitInstance.refreshSupportedWallets();
          const hasAvailable = wallets.some((w: any) => w.isAvailable);
          setIsWalletAvailable(hasAvailable);

          if (!hasAvailable) {
            const freighterDetected = detectFreighterExtension();
            if (freighterDetected) {
              setIsWalletAvailable(true);
              setUseDirectFreighter(true);
            }
          }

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
        } else {
          const freighterDetected = detectFreighterExtension();
          setIsWalletAvailable(freighterDetected);
          if (freighterDetected) {
            setUseDirectFreighter(true);
          }
        }

        const savedAddress = localStorage.getItem("stellar_wallet_address");
        if (savedAddress) {
          setWalletAddress(savedAddress);
        }
      } catch (e) {
        console.error("Wallet initialization error:", e);
        setIsWalletAvailable(false);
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
      if (useDirectFreighter || !kitInstance) {
        const address = await connectFreighterDirect();
        if (address) {
          setWalletAddress(address);
          localStorage.setItem("stellar_wallet_address", address);
          return true;
        }
        return false;
      }

      const wallets = await kitInstance.refreshSupportedWallets();
      const available = wallets.filter((w: any) => w.isAvailable);

      if (available.length === 0) {
        const address = await connectFreighterDirect();
        if (address) {
          setWalletAddress(address);
          localStorage.setItem("stellar_wallet_address", address);
          setUseDirectFreighter(true);
          return true;
        }
        return false;
      }

      const { address } = await kitInstance.authModal();
      if (address) {
        setWalletAddress(address);
        localStorage.setItem("stellar_wallet_address", address);
        return true;
      }
      return false;
    } catch (e) {
      console.error("Wallet connection error:", e);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [useDirectFreighter]);

  const openWalletModal = useCallback(async () => {
    await connectWallet();
  }, [connectWallet]);

  const disconnectWallet = useCallback(() => {
    if (kitInstance) {
      try { kitInstance.disconnect(); } catch {}
    }
    setWalletAddress(null);
    localStorage.removeItem("stellar_wallet_address");
  }, []);

  const signTransaction = useCallback(async (xdr: string, opts?: { networkPassphrase?: string }): Promise<{ signedTxXdr: string }> => {
    if (useDirectFreighter || !kitInstance) {
      return signWithFreighter(xdr, opts);
    }
    const result = await kitInstance.signTransaction(xdr, {
      networkPassphrase: opts?.networkPassphrase,
      address: walletAddress || undefined,
    });
    return { signedTxXdr: result.signedTxXdr };
  }, [walletAddress, useDirectFreighter]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        isWalletAvailable,
        isFreighterInstalled: isWalletAvailable,
        isConnecting,
        isKitReady,
        connectWallet,
        disconnectWallet,
        signTransaction,
        openWalletModal,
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
