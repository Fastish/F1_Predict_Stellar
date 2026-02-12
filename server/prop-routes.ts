import type { Express } from "express";
import { storage } from "./storage";
import { createPropMarketSchema, takePropPositionSchema, submitPropResolutionSchema } from "@shared/schema";
import {
  getUSDCBalance,
  buildUSDCPaymentTransaction,
  verifySignedTransaction,
  submitSignedTransaction,
  sendUSDCPayment,
  getPlatformAddress,
  invokeStartGame,
} from "./stellar";
import { randomBytes, createHash } from "crypto";

interface PendingPropTransaction {
  userId: string;
  walletAddress: string;
  stakeAmount: number;
  marketId: string;
  outcome: string;
  createdAt: number;
}

const pendingPropTransactions = new Map<string, PendingPropTransaction>();

setInterval(() => {
  const now = Date.now();
  const entries = Array.from(pendingPropTransactions.entries());
  for (const [nonce, tx] of entries) {
    if (now - tx.createdAt > 10 * 60 * 1000) {
      pendingPropTransactions.delete(nonce);
    }
  }
}, 60 * 1000);

export function registerPropRoutes(app: Express): void {
  app.get("/api/props", async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      const category = req.query.category as string | undefined;
      const markets = await storage.getPropMarkets(status, category);

      const marketsWithCreator = await Promise.all(
        markets.map(async (market) => {
          const creator = await storage.getUser(market.creatorId);
          const positions = await storage.getPropPositionsByMarket(market.id);
          const resolutions = await storage.getPropResolutionsByMarket(market.id);
          const totalStake = market.totalYesStake + market.totalNoStake;
          const yesOdds = totalStake > 0 ? market.totalYesStake / totalStake : 0.5;
          const noOdds = totalStake > 0 ? market.totalNoStake / totalStake : 0.5;
          return {
            ...market,
            creatorName: creator?.username || "Unknown",
            positionCount: positions.length,
            resolutionCount: resolutions.length,
            yesOdds,
            noOdds,
          };
        })
      );

      res.json(marketsWithCreator);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch prop markets" });
    }
  });

  app.get("/api/props/:id", async (req, res) => {
    try {
      const market = await storage.getPropMarket(req.params.id);
      if (!market) {
        return res.status(404).json({ error: "Market not found" });
      }

      const creator = await storage.getUser(market.creatorId);
      const positions = await storage.getPropPositionsByMarket(market.id);
      const resolutions = await storage.getPropResolutionsByMarket(market.id);
      const totalStake = market.totalYesStake + market.totalNoStake;
      const yesOdds = totalStake > 0 ? market.totalYesStake / totalStake : 0.5;
      const noOdds = totalStake > 0 ? market.totalNoStake / totalStake : 0.5;

      const positionsWithUsers = await Promise.all(
        positions.map(async (pos) => {
          const user = await storage.getUser(pos.userId);
          return { ...pos, username: user?.username || "Unknown" };
        })
      );

      const resolutionsWithUsers = await Promise.all(
        resolutions.map(async (res) => {
          const user = await storage.getUser(res.submittedBy);
          return { ...res, submitterName: user?.username || "Unknown" };
        })
      );

      res.json({
        ...market,
        creatorName: creator?.username || "Unknown",
        positions: positionsWithUsers,
        resolutions: resolutionsWithUsers,
        yesOdds,
        noOdds,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch market details" });
    }
  });

  app.post("/api/props", async (req, res) => {
    try {
      const parsed = createPropMarketSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
      }

      const { creatorId, question, description, outcomeYesLabel, outcomeNoLabel, category, resolutionSource, resolutionSourceUrl, resolutionCriteriaYes, resolutionCriteriaNo, stakeAmount, expiresAt } = parsed.data;

      const user = await storage.getUser(creatorId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const sessionId = (Date.now() % 2147483647);

      const market = await storage.createPropMarket({
        creatorId,
        question,
        description: description || null,
        outcomeYesLabel,
        outcomeNoLabel,
        category,
        resolutionSource: resolutionSource || null,
        resolutionSourceUrl: resolutionSourceUrl || null,
        resolutionCriteriaYes: resolutionCriteriaYes || null,
        resolutionCriteriaNo: resolutionCriteriaNo || null,
        stakeAmount,
        status: "open",
        totalYesStake: 0,
        totalNoStake: 0,
        yesPositions: 0,
        noPositions: 0,
        resolvedOutcome: null,
        gameHubSessionId: sessionId,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });

      const playerAddress = user.walletAddress || getPlatformAddress() || "";
      if (playerAddress) {
        try {
          const gameResult = await invokeStartGame(
            playerAddress,
            sessionId,
            stakeAmount,
            stakeAmount,
          );
          if (gameResult.success && gameResult.transactionHash) {
            await storage.updatePropMarket(market.id, {
              gameHubTxHash: gameResult.transactionHash,
            });
            market.gameHubTxHash = gameResult.transactionHash;
            console.log(`[GameHub] Market ${market.id} registered with tx: ${gameResult.transactionHash}`);
          } else {
            console.warn(`[GameHub] start_game failed for market ${market.id}: ${gameResult.error}`);
          }
        } catch (gameErr: any) {
          console.warn(`[GameHub] start_game error for market ${market.id}:`, gameErr.message);
        }
      }

      res.json(market);
    } catch (error) {
      console.error("Error creating prop market:", error);
      res.status(500).json({ error: "Failed to create market" });
    }
  });

  app.post("/api/props/:id/build-transaction", async (req, res) => {
    try {
      const { userId, outcome, stakeAmount, walletAddress: clientWalletAddress } = req.body;
      const marketId = req.params.id;

      if (!userId || !outcome || !stakeAmount) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const market = await storage.getPropMarket(marketId);
      if (!market) {
        return res.status(404).json({ error: "Market not found" });
      }
      if (market.status !== "open") {
        return res.status(400).json({ error: "Market is not open for trading" });
      }
      if (market.expiresAt && new Date(market.expiresAt) <= new Date()) {
        return res.status(400).json({ error: "This market has expired. Betting is closed." });
      }

      let user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (!user.walletAddress && clientWalletAddress) {
        const linked = await storage.linkWallet(userId, clientWalletAddress);
        if (linked) user = linked;
      }

      if (!user?.walletAddress) {
        return res.status(400).json({ error: "Wallet not connected. Please connect your Stellar wallet first." });
      }

      const amount = parseFloat(stakeAmount);
      if (isNaN(amount) || amount <= 0) {
        return res.status(400).json({ error: "Invalid stake amount" });
      }

      const usdcBalance = await getUSDCBalance(user.walletAddress);
      if (parseFloat(usdcBalance) < amount) {
        return res.status(400).json({
          error: `Insufficient USDC. Need $${amount.toFixed(2)}, have $${parseFloat(usdcBalance).toFixed(2)}`,
        });
      }

      const txResult = await buildUSDCPaymentTransaction(
        user.walletAddress,
        amount.toFixed(7),
        `prop:${marketId.slice(0, 15)}`
      );

      if (!txResult.success) {
        return res.status(500).json({ error: txResult.error });
      }

      const nonce = randomBytes(16).toString("hex");
      pendingPropTransactions.set(nonce, {
        userId,
        walletAddress: user.walletAddress,
        stakeAmount: amount,
        marketId,
        outcome,
        createdAt: Date.now(),
      });

      res.json({
        nonce,
        xdr: txResult.xdr,
        networkPassphrase: txResult.networkPassphrase,
        stakeAmount: amount,
      });
    } catch (error: any) {
      console.error("Error building prop transaction:", error);
      res.status(400).json({ error: error.message || "Failed to build transaction" });
    }
  });

  app.post("/api/props/submit-signed", async (req, res) => {
    try {
      const { signedXdr, nonce } = req.body;

      if (!signedXdr || !nonce) {
        return res.status(400).json({ error: "Missing signed transaction or nonce" });
      }

      const pending = pendingPropTransactions.get(nonce);
      if (!pending) {
        return res.status(400).json({
          error: "Invalid or expired transaction. Please start a new bet.",
        });
      }

      pendingPropTransactions.delete(nonce);

      if (Date.now() - pending.createdAt > 5 * 60 * 1000) {
        return res.status(400).json({
          error: "Transaction expired. Please start a new bet.",
        });
      }

      const verification = verifySignedTransaction(
        signedXdr,
        pending.walletAddress,
        pending.stakeAmount.toFixed(7)
      );

      if (!verification.valid) {
        return res.status(400).json({
          error: `Transaction verification failed: ${verification.error}`,
        });
      }

      const submitResult = await submitSignedTransaction(signedXdr);

      if (!submitResult.success) {
        return res.status(400).json({ error: submitResult.error });
      }

      const market = await storage.getPropMarket(pending.marketId);
      if (!market) {
        return res.status(400).json({ error: "Market not found" });
      }

      if (market.status !== "open") {
        return res.status(400).json({ error: "Market is no longer open" });
      }

      const position = await storage.createPropPosition({
        marketId: pending.marketId,
        userId: pending.userId,
        walletAddress: pending.walletAddress,
        outcome: pending.outcome,
        stakeAmount: pending.stakeAmount,
        payout: null,
        status: "active",
      });

      const updates: any = {};
      if (pending.outcome === "yes") {
        updates.totalYesStake = market.totalYesStake + pending.stakeAmount;
        updates.yesPositions = market.yesPositions + 1;
      } else {
        updates.totalNoStake = market.totalNoStake + pending.stakeAmount;
        updates.noPositions = market.noPositions + 1;
      }
      await storage.updatePropMarket(pending.marketId, updates);

      res.json({
        position,
        transactionHash: submitResult.transactionHash,
        stakeAmount: pending.stakeAmount,
      });
    } catch (error: any) {
      console.error("Error submitting signed prop transaction:", error);
      res.status(500).json({ error: error.message || "Failed to submit transaction" });
    }
  });

  app.post("/api/props/:id/position", async (req, res) => {
    try {
      const parsed = takePropPositionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
      }

      const { marketId, userId, outcome, stakeAmount } = parsed.data;

      const market = await storage.getPropMarket(marketId);
      if (!market) {
        return res.status(404).json({ error: "Market not found" });
      }
      if (market.status !== "open") {
        return res.status(400).json({ error: "Market is not open for trading" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.balance < stakeAmount) {
        return res.status(400).json({ error: "Insufficient balance" });
      }

      await storage.updateUserBalance(userId, user.balance - stakeAmount);

      const position = await storage.createPropPosition({
        marketId,
        userId,
        walletAddress: user.walletAddress || null,
        outcome,
        stakeAmount,
        payout: null,
        status: "active",
      });

      const updates: any = {};
      if (outcome === "yes") {
        updates.totalYesStake = market.totalYesStake + stakeAmount;
        updates.yesPositions = market.yesPositions + 1;
      } else {
        updates.totalNoStake = market.totalNoStake + stakeAmount;
        updates.noPositions = market.noPositions + 1;
      }
      await storage.updatePropMarket(marketId, updates);

      res.json(position);
    } catch (error) {
      console.error("Error taking position:", error);
      res.status(500).json({ error: "Failed to take position" });
    }
  });

  app.post("/api/props/:id/resolve", async (req, res) => {
    try {
      const parsed = submitPropResolutionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
      }

      const { marketId, userId, claimedOutcome, proofType, proofData, sourceUrl } = parsed.data;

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

      if (market.resolutionSourceUrl && sourceUrl) {
        const normalizeUrl = (url: string) => url.replace(/\/+$/, "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "");
        if (normalizeUrl(sourceUrl) !== normalizeUrl(market.resolutionSourceUrl)) {
          return res.status(400).json({
            error: "Source URL does not match the market's defined resolution source",
            expectedSource: market.resolutionSourceUrl,
          });
        }
      }

      const proofHash = createHash("sha256").update(proofData).digest("hex");
      let enrichedProofData = proofData;
      try {
        const parsed = JSON.parse(proofData);
        parsed.proof_hash = proofHash;
        enrichedProofData = JSON.stringify(parsed);
      } catch {
        enrichedProofData = JSON.stringify({ raw: proofData, proof_hash: proofHash });
      }

      const resolution = await storage.createPropResolution({
        marketId,
        submittedBy: userId,
        claimedOutcome,
        proofType,
        proofData: enrichedProofData,
        sourceUrl: sourceUrl || null,
        verificationStatus: "pending",
        rejectionReason: null,
      });

      const verified = proofData && proofData.length > 0;

      if (verified) {
        const freshMarket = await storage.getPropMarket(marketId);
        if (freshMarket?.status === "resolved") {
          await storage.updatePropResolutionStatus(resolution.id, "rejected", "Market already resolved");
          return res.status(400).json({ error: "Market was already resolved by another proof" });
        }

        await storage.updatePropResolutionStatus(resolution.id, "verified");

        await storage.updatePropMarket(marketId, {
          status: "resolved",
          resolvedOutcome: claimedOutcome,
          resolvedAt: new Date(),
        });

        const positions = await storage.getPropPositionsByMarket(marketId);
        const winningPositions = positions.filter(p => p.outcome === claimedOutcome && p.status === "active");
        const losingPositions = positions.filter(p => p.outcome !== claimedOutcome && p.status === "active");

        const totalPot = market.totalYesStake + market.totalNoStake;
        const totalWinningStake = winningPositions.reduce((sum, p) => sum + p.stakeAmount, 0);

        for (const pos of winningPositions) {
          const shareOfPot = totalWinningStake > 0 ? (pos.stakeAmount / totalWinningStake) * totalPot : 0;
          const user = await storage.getUser(pos.userId);
          let txHash: string | undefined;
          if (user) {
            await storage.updateUserBalance(pos.userId, user.balance + shareOfPot);
            const payoutWallet = pos.walletAddress || user.walletAddress;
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
          await storage.updatePropPosition(pos.id, {
            payout: shareOfPot,
            status: "won",
            ...(txHash ? { transactionHash: txHash } : {}),
          });
        }

        for (const pos of losingPositions) {
          await storage.updatePropPosition(pos.id, {
            payout: 0,
            status: "lost",
          });
        }

        res.json({ resolution, status: "verified", payoutsDistributed: winningPositions.length });
      } else {
        res.json({ resolution, status: "pending" });
      }
    } catch (error) {
      console.error("Error submitting resolution:", error);
      res.status(500).json({ error: "Failed to submit resolution" });
    }
  });

  app.post("/api/props/:id/retry-payouts", async (req, res) => {
    try {
      const { userId } = req.body;
      const marketId = req.params.id;
      const market = await storage.getPropMarket(marketId);
      if (!market) return res.status(404).json({ error: "Market not found" });
      if (market.status !== "resolved" || !market.resolvedOutcome) {
        return res.status(400).json({ error: "Market is not resolved" });
      }
      if (!userId || market.creatorId !== userId) {
        return res.status(403).json({ error: "Only the market creator can retry payouts" });
      }

      const positions = await storage.getPropPositionsByMarket(marketId);
      const winningPositions = positions.filter(p => p.outcome === market.resolvedOutcome);
      const totalPot = market.totalYesStake + market.totalNoStake;
      const totalWinningStake = winningPositions.reduce((sum, p) => sum + p.stakeAmount, 0);

      const results: Array<{ positionId: string; wallet: string; amount: number; txHash?: string; error?: string }> = [];

      for (const pos of winningPositions) {
        if (pos.transactionHash) {
          results.push({ positionId: pos.id, wallet: pos.walletAddress || "", amount: pos.payout || 0, txHash: pos.transactionHash });
          continue;
        }
        const shareOfPot = totalWinningStake > 0 ? (pos.stakeAmount / totalWinningStake) * totalPot : 0;
        const user = await storage.getUser(pos.userId);
        const payoutWallet = pos.walletAddress || user?.walletAddress;
        if (!payoutWallet) {
          results.push({ positionId: pos.id, wallet: "none", amount: shareOfPot, error: "No wallet address" });
          continue;
        }
        try {
          const payoutResult = await sendUSDCPayment(payoutWallet, shareOfPot.toFixed(7), `win:${marketId.slice(0, 15)}`);
          if (payoutResult.success) {
            await storage.updatePropPosition(pos.id, { transactionHash: payoutResult.transactionHash });
            console.log(`[RetryPayout] Sent $${shareOfPot.toFixed(2)} USDC to ${payoutWallet} (tx: ${payoutResult.transactionHash})`);
            results.push({ positionId: pos.id, wallet: payoutWallet, amount: shareOfPot, txHash: payoutResult.transactionHash });
          } else {
            console.error(`[RetryPayout] Failed for ${payoutWallet}: ${payoutResult.error}`);
            results.push({ positionId: pos.id, wallet: payoutWallet, amount: shareOfPot, error: payoutResult.error });
          }
        } catch (err: any) {
          console.error("[RetryPayout] Exception:", err);
          results.push({ positionId: pos.id, wallet: payoutWallet, amount: shareOfPot, error: err.message });
        }
      }

      res.json({ marketId, resolvedOutcome: market.resolvedOutcome, payouts: results });
    } catch (error) {
      console.error("Error retrying payouts:", error);
      res.status(500).json({ error: "Failed to retry payouts" });
    }
  });

  app.get("/api/props/user/:userId/positions", async (req, res) => {
    try {
      const walletFilter = req.query.wallet as string | undefined;
      let positions = await storage.getPropPositionsByUser(req.params.userId);

      if (walletFilter) {
        positions = positions.filter(p => p.walletAddress === walletFilter);
      }

      const positionsWithMarket = await Promise.all(
        positions.map(async (pos) => {
          const market = await storage.getPropMarket(pos.marketId);
          return {
            ...pos,
            question: market?.question || "Unknown",
            marketStatus: market?.status || "unknown",
            outcomeYesLabel: market?.outcomeYesLabel || "Yes",
            outcomeNoLabel: market?.outcomeNoLabel || "No",
            totalYesStake: market?.totalYesStake || 0,
            totalNoStake: market?.totalNoStake || 0,
          };
        })
      );
      res.json(positionsWithMarket);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user positions" });
    }
  });
}
