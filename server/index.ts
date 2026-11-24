import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { SupportAgent } from "./agent.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const agent = new SupportAgent(process.env.GEMINI_API_KEY!);
let isConnected = false;

const confirmationStore = new Map<string, { toolName: string; args: any }>();

app.post("/api/chat", async (req, res) => {
  try {
    if (!isConnected) {
      await agent.connect();
      isConnected = true;
    }

    const { message, confirmTool } = req.body;
    const confirmedTools = new Set<string>();

    if (confirmTool) {
      const pending = confirmationStore.get(confirmTool);
      if (pending) {
        confirmedTools.add(pending.toolName);
        const result = await agent.chat(
          `Yes, please create the support ticket for order ${pending.args.orderId} with issue: ${pending.args.issue}`,
          confirmedTools
        );
        confirmationStore.delete(confirmTool);
        return res.json(result);
      }
    }

    const result = await agent.chat(message, confirmedTools);

    if (result.pendingConfirmation) {
      const confirmId = `confirm-${Date.now()}`;
      confirmationStore.set(confirmId, result.pendingConfirmation);
      return res.json({
        ...result,
        confirmId,
        pendingConfirmation: result.pendingConfirmation,
      });
    }

    res.json(result);
  } catch (error: any) {
    console.error("Chat error:", error);
    res.status(500).json({
      text: `Sorry, an error occurred: ${error.message}`,
      toolHistory: [],
      error: true,
    });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", connected: isConnected });
});

// ✅ নতুন root রুট
app.get("/", (_req, res) => {
  res.json({
    message: "Customer Support Agent Backend is running",
    endpoints: {
      chat: "POST /api/chat",
      health: "GET /api/health",
    },
    frontend: "http://localhost:3000",
  });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});