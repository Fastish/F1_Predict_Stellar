import type { Express } from "express";
import { storage } from "./storage";
import { sendUSDCPayment } from "./stellar";
import { createHash } from "crypto";

const COINGECKO_BASE = "https://api.coingecko.com/api/v3";

const SUPPORTED_COINS: Record<string, { name: string; symbol: string }> = {
  bitcoin: { name: "Bitcoin", symbol: "BTC" },
  ethereum: { name: "Ethereum", symbol: "ETH" },
  stellar: { name: "Stellar", symbol: "XLM" },
  solana: { name: "Solana", symbol: "SOL" },
  ripple: { name: "XRP", symbol: "XRP" },
  cardano: { name: "Cardano", symbol: "ADA" },
  dogecoin: { name: "Dogecoin", symbol: "DOGE" },
  polkadot: { name: "Polkadot", symbol: "DOT" },
  "avalanche-2": { name: "Avalanche", symbol: "AVAX" },
  chainlink: { name: "Chainlink", symbol: "LINK" },
};

interface CoinGeckoSimplePrice {
  [coinId: string]: {
    usd: number;
    usd_24h_change?: number;
    usd_market_cap?: number;
    last_updated_at?: number;
  };
}

async function fetchCoinPrice(coinId: string): Promise<{ price: number; change24h: number; timestamp: number } | null> {
  try {
    const url = `${COINGECKO_BASE}/simple/price?ids=${coinId}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true`;
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`CoinGecko API error: ${response.status}`);
      return null;
    }
    const data: CoinGeckoSimplePrice = await response.json();
    const coinData = data[coinId];
    if (!coinData) return null;
    return {
      price: coinData.usd,
      change24h: coinData.usd_24h_change || 0,
      timestamp: coinData.last_updated_at || Math.floor(Date.now() / 1000),
    };
  } catch (err) {
    console.error("Failed to fetch coin price:", err);
    return null;
  }
}

async function fetchMultipleCoinPrices(coinIds: string[]): Promise<Record<string, { price: number; change24h: number; symbol: string; name: string }>> {
  try {
    const ids = coinIds.join(",");
    const url = `${COINGECKO_BASE}/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`;
    const response = await fetch(url);
    if (!response.ok) return {};
    const data: CoinGeckoSimplePrice = await response.json();
    const result: Record<string, { price: number; change24h: number; symbol: string; name: string }> = {};
    for (const [coinId, coinData] of Object.entries(data)) {
      const info = SUPPORTED_COINS[coinId];
      if (info) {
        result[coinId] = {
          price: coinData.usd,
          change24h: coinData.usd_24h_change || 0,
          symbol: info.symbol,
          name: info.name,
        };
      }
    }
    return result;
  } catch (err) {
    console.error("Failed to fetch coin prices:", err);
    return {};
  }
}

export function registerCryptoRoutes(app: Express): void {
  app.get("/api/crypto/coins", (_req, res) => {
    const coins = Object.entries(SUPPORTED_COINS).map(([id, info]) => ({
      id,
      ...info,
    }));
    res.json(coins);
  });

  app.get("/api/crypto/prices", async (_req, res) => {
    try {
      const coinIds = Object.keys(SUPPORTED_COINS);
      const prices = await fetchMultipleCoinPrices(coinIds);
      res.json(prices);
    } catch (error) {
      console.error("Error fetching prices:", error);
      res.status(500).json({ error: "Failed to fetch crypto prices" });
    }
  });

  app.get("/api/crypto/price/:coinId", async (req, res) => {
    try {
      const coinId = req.params.coinId.toLowerCase();
      const coin = SUPPORTED_COINS[coinId];
      if (!coin) {
        return res.status(400).json({ error: "Unsupported coin", supported: Object.keys(SUPPORTED_COINS) });
      }
      const priceData = await fetchCoinPrice(coinId);
      if (!priceData) {
        return res.status(502).json({ error: "Failed to fetch price from CoinGecko" });
      }
      res.json({
        coinId,
        ...coin,
        ...priceData,
        source: "CoinGecko",
        sourceUrl: `https://www.coingecko.com/en/coins/${coinId}`,
        apiUrl: `${COINGECKO_BASE}/simple/price?ids=${coinId}&vs_currencies=usd`,
      });
    } catch (error) {
      console.error("Error fetching coin price:", error);
      res.status(500).json({ error: "Failed to fetch crypto price" });
    }
  });

  app.post("/api/crypto/create-price-market", async (req, res) => {
    try {
      const { creatorId, coinId, targetPrice, direction, stakeAmount, expiresAt } = req.body;

      if (!creatorId || !coinId || targetPrice == null || !direction) {
        return res.status(400).json({ error: "Missing required fields: creatorId, coinId, targetPrice, direction" });
      }

      const coin = SUPPORTED_COINS[coinId.toLowerCase()];
      if (!coin) {
        return res.status(400).json({ error: "Unsupported coin" });
      }

      const user = await storage.getUser(creatorId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const priceData = await fetchCoinPrice(coinId.toLowerCase());
      if (!priceData) {
        return res.status(502).json({ error: "Failed to fetch current price from CoinGecko" });
      }

      const dirLabel = direction === "above" ? "above" : "below";
      const question = `Will ${coin.name} (${coin.symbol}) be ${dirLabel} $${Number(targetPrice).toLocaleString()} USD?`;
      const description = `This market resolves based on the ${coin.name} (${coin.symbol}) price from CoinGecko. Current price at creation: $${priceData.price.toLocaleString()}. Target: $${Number(targetPrice).toLocaleString()}.`;

      const sourceUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${coinId.toLowerCase()}&vs_currencies=usd`;

      const market = await storage.createPropMarket({
        creatorId,
        question,
        description,
        outcomeYesLabel: `${dirLabel === "above" ? "Above" : "Below"} $${Number(targetPrice).toLocaleString()}`,
        outcomeNoLabel: `${dirLabel === "above" ? "At or Below" : "At or Above"} $${Number(targetPrice).toLocaleString()}`,
        category: "crypto",
        resolutionSource: `CoinGecko ${coin.name} (${coin.symbol}) Price API`,
        resolutionSourceUrl: sourceUrl,
        resolutionCriteriaYes: direction === "above"
          ? `${coin.symbol} price on CoinGecko is strictly above $${Number(targetPrice).toLocaleString()}`
          : `${coin.symbol} price on CoinGecko is strictly below $${Number(targetPrice).toLocaleString()}`,
        resolutionCriteriaNo: direction === "above"
          ? `${coin.symbol} price on CoinGecko is at or below $${Number(targetPrice).toLocaleString()}`
          : `${coin.symbol} price on CoinGecko is at or above $${Number(targetPrice).toLocaleString()}`,
        stakeAmount: stakeAmount || 10,
        status: "open",
        totalYesStake: 0,
        totalNoStake: 0,
        yesPositions: 0,
        noPositions: 0,
        resolvedOutcome: null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });

      res.json({
        market,
        currentPrice: priceData.price,
        targetPrice: Number(targetPrice),
        direction,
        coin: { id: coinId, ...coin },
      });
    } catch (error) {
      console.error("Error creating crypto market:", error);
      res.status(500).json({ error: "Failed to create crypto price market" });
    }
  });

  app.post("/api/crypto/verify-and-resolve/:marketId", async (req, res) => {
    try {
      const { userId } = req.body;
      const marketId = req.params.marketId;

      if (!userId) {
        return res.status(400).json({ error: "Missing userId" });
      }

      const market = await storage.getPropMarket(marketId);
      if (!market) {
        return res.status(404).json({ error: "Market not found" });
      }
      if (market.status === "resolved") {
        return res.status(400).json({ error: "Market is already resolved" });
      }

      if (market.expiresAt && new Date(market.expiresAt) > new Date()) {
        return res.status(400).json({
          error: "Market has not expired yet. Resolution is not allowed until the countdown reaches zero.",
          expiresAt: market.expiresAt,
        });
      }

      if (!market.resolutionSourceUrl) {
        return res.status(400).json({ error: "Market does not have a CoinGecko resolution source URL" });
      }

      const urlMatch = market.resolutionSourceUrl.match(/ids=([a-z0-9_-]+)/i);
      if (!urlMatch) {
        return res.status(400).json({ error: "Could not extract coin ID from resolution source URL" });
      }

      const coinId = urlMatch[1];
      const priceData = await fetchCoinPrice(coinId);
      if (!priceData) {
        return res.status(502).json({ error: "Failed to fetch current price from CoinGecko" });
      }

      const questionLower = market.question.toLowerCase();
      const targetMatch = market.resolutionCriteriaYes?.match(/\$([0-9,.]+)/);
      if (!targetMatch) {
        return res.status(400).json({ error: "Could not parse target price from resolution criteria" });
      }

      const targetPrice = parseFloat(targetMatch[1].replace(/,/g, ""));
      const isAboveMarket = questionLower.includes("above");

      let outcome: "yes" | "no";
      if (isAboveMarket) {
        outcome = priceData.price > targetPrice ? "yes" : "no";
      } else {
        outcome = priceData.price < targetPrice ? "yes" : "no";
      }

      const proofPayload = {
        source: "CoinGecko API",
        apiUrl: market.resolutionSourceUrl,
        coinId,
        fetchedPrice: priceData.price,
        targetPrice,
        direction: isAboveMarket ? "above" : "below",
        outcome,
        timestamp: new Date().toISOString(),
        unixTimestamp: priceData.timestamp,
      };
      const proofHash = createHash("sha256").update(JSON.stringify(proofPayload)).digest("hex");
      const proofData = JSON.stringify({ ...proofPayload, proof_hash: proofHash });

      const resolution = await storage.createPropResolution({
        marketId,
        submittedBy: userId,
        claimedOutcome: outcome,
        proofType: "api_verified",
        proofData,
        sourceUrl: market.resolutionSourceUrl,
        verificationStatus: "verified",
        rejectionReason: null,
      });

      await storage.updatePropMarket(marketId, {
        status: "resolved",
        resolvedOutcome: outcome,
        resolvedAt: new Date(),
      });

      const positions = await storage.getPropPositionsByMarket(marketId);
      const winningPositions = positions.filter(p => p.outcome === outcome && p.status === "active");
      const losingPositions = positions.filter(p => p.outcome !== outcome && p.status === "active");

      const totalPot = market.totalYesStake + market.totalNoStake;
      const totalWinningStake = winningPositions.reduce((sum, p) => sum + p.stakeAmount, 0);

      let payoutsDistributed = 0;
      for (const pos of winningPositions) {
        const shareOfPot = totalWinningStake > 0 ? (pos.stakeAmount / totalWinningStake) * totalPot : 0;
        const posUser = await storage.getUser(pos.userId);
        let txHash: string | undefined;
        if (posUser) {
          await storage.updateUserBalance(posUser.id, posUser.balance + shareOfPot);
          const payoutWallet = pos.walletAddress || posUser.walletAddress;
          if (payoutWallet) {
            try {
              const payoutResult = await sendUSDCPayment(payoutWallet, shareOfPot.toFixed(7), `win:${marketId.slice(0, 15)}`);
              if (payoutResult.success) {
                txHash = payoutResult.transactionHash;
                console.log(`[Payout] Sent $${shareOfPot.toFixed(2)} USDC to ${payoutWallet} (tx: ${txHash})`);
              } else {
                console.error(`[Payout] Failed for ${payoutWallet}: ${payoutResult.error}`);
              }
            } catch (payoutErr) {
              console.error("[Payout] Stellar payout exception for user:", pos.userId, payoutErr);
            }
          }
        }
        await storage.updatePropPosition(pos.id, { payout: shareOfPot, status: "won", ...(txHash ? { transactionHash: txHash } : {}) });
        payoutsDistributed++;
      }

      for (const pos of losingPositions) {
        await storage.updatePropPosition(pos.id, { payout: 0, status: "lost" });
      }

      res.json({
        resolution,
        outcome,
        livePrice: priceData.price,
        targetPrice,
        direction: isAboveMarket ? "above" : "below",
        proofData: JSON.parse(proofData),
        payoutsDistributed,
        totalPot,
      });
    } catch (error) {
      console.error("Error verifying and resolving:", error);
      res.status(500).json({ error: "Failed to verify and resolve market" });
    }
  });
}
