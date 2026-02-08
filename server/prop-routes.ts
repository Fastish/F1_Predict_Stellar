import type { Express } from "express";
import { storage } from "./storage";
import { createPropMarketSchema, takePropPositionSchema, submitPropResolutionSchema } from "@shared/schema";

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
        gameHubSessionId: null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });

      res.json(market);
    } catch (error) {
      console.error("Error creating prop market:", error);
      res.status(500).json({ error: "Failed to create market" });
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

      const { marketId, userId, claimedOutcome, proofType, proofData, sourceUrl, sourceEvidence } = parsed.data;

      const market = await storage.getPropMarket(marketId);
      if (!market) {
        return res.status(404).json({ error: "Market not found" });
      }
      if (market.status === "resolved") {
        return res.status(400).json({ error: "Market is already resolved" });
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

      const resolution = await storage.createPropResolution({
        marketId,
        submittedBy: userId,
        claimedOutcome,
        proofType,
        proofData: proofData || null,
        sourceUrl: sourceUrl || null,
        sourceEvidence: sourceEvidence || null,
        verificationStatus: "pending",
        rejectionReason: null,
      });

      // Auto-verify for hackathon demo (in production, would verify ZK proof on-chain via Soroban verifier contract)
      const verified = proofData && proofData.length > 0;

      if (verified) {
        // Re-check market status to prevent race conditions with concurrent resolutions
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

        // Distribute payouts to winners
        const positions = await storage.getPropPositionsByMarket(marketId);
        const winningPositions = positions.filter(p => p.outcome === claimedOutcome && p.status === "active");
        const losingPositions = positions.filter(p => p.outcome !== claimedOutcome && p.status === "active");

        const totalPot = market.totalYesStake + market.totalNoStake;
        const totalWinningStake = winningPositions.reduce((sum, p) => sum + p.stakeAmount, 0);

        for (const pos of winningPositions) {
          const shareOfPot = totalWinningStake > 0 ? (pos.stakeAmount / totalWinningStake) * totalPot : 0;
          const user = await storage.getUser(pos.userId);
          if (user) {
            await storage.updateUserBalance(pos.userId, user.balance + shareOfPot);
          }
          await storage.updatePropPosition(pos.id, {
            payout: shareOfPot,
            status: "won",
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

  app.get("/api/props/user/:userId/positions", async (req, res) => {
    try {
      const positions = await storage.getPropPositionsByUser(req.params.userId);
      const positionsWithMarket = await Promise.all(
        positions.map(async (pos) => {
          const market = await storage.getPropMarket(pos.marketId);
          return { ...pos, question: market?.question || "Unknown", marketStatus: market?.status || "unknown" };
        })
      );
      res.json(positionsWithMarket);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user positions" });
    }
  });
}
