import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { GoogleGenAI, FunctionCallingConfigMode } from "@google/genai";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { existsSync } from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface ToolHistoryItem {
  name: string;
  arguments: any;
  result: string;
  isError: boolean;
  timestamp: string;
}

export interface ChatResponse {
  text: string;
  toolHistory: ToolHistoryItem[];
  pendingConfirmation: {
    toolName: string;
    args: any;
  } | null;
}

export class SupportAgent {
  private mcpClient: Client;
  private ai: GoogleGenAI;
  private tools: any[] = [];

  constructor(geminiApiKey: string) {
    this.ai = new GoogleGenAI({ apiKey: geminiApiKey });
    this.mcpClient = new Client(
      { name: "support-agent-client", version: "1.0.0" },
      { capabilities: {} }
    );
  }

  async connect() {
    const mcpServerScript = join(__dirname, "mcp-server.ts");
    const tsxCliPath = join(__dirname, "../node_modules/tsx/dist/cli.mjs");

    let transport: StdioClientTransport;

    if (existsSync(tsxCliPath)) {
      transport = new StdioClientTransport({
        command: process.execPath,
        args: [tsxCliPath, mcpServerScript],
      });
    } else if (process.platform === "win32") {
      transport = new StdioClientTransport({
        command: "cmd.exe",
        args: ["/c", "npx", "tsx", mcpServerScript],
      });
    } else {
      transport = new StdioClientTransport({
        command: "npx",
        args: ["tsx", mcpServerScript],
      });
    }

    await this.mcpClient.connect(transport);

    const toolsResponse = await this.mcpClient.listTools();
    this.tools = toolsResponse.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    }));

    console.log(`Connected to MCP. Tools: ${this.tools.map((t: any) => t.name).join(", ")}`);
  }

  async chat(userMessage: string, confirmedTools: Set<string> = new Set()): Promise<ChatResponse> {
    const contents: any[] = [
      { role: "user", parts: [{ text: userMessage }] },
    ];

    const toolHistory: ToolHistoryItem[] = [];
    const MAX_ROUNDS = 5;

    const candidateModels = [
      process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
    ].filter((v, i, a) => a.indexOf(v) === i);

    for (let round = 0; round < MAX_ROUNDS; round++) {
      let response: any = null;
      let lastError: any = null;

      for (const model of candidateModels) {
        try {
          response = await this.ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction:
                "You are a helpful and polite customer support agent for an e-commerce platform. " +
                "You have access to tools for checking order status, retrieving return policies, and creating support tickets. " +
                "Always be clear, concise, and helpful. When presenting order status or policies, format the information cleanly.",
              tools: [{ functionDeclarations: this.tools }],
              toolConfig: {
                functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO },
              },
            },
          });
          if (response) break;
        } catch (err: any) {
          lastError = err;
          console.warn(`Model ${model} failed, trying next fallback...`, err.message);
        }
      }

      if (!response) {
        throw lastError || new Error("Failed to get response from AI models.");
      }

      if (!response.functionCalls || response.functionCalls.length === 0) {
        return {
          text: response.text ?? "",
          toolHistory,
          pendingConfirmation: null,
        };
      }

      // Check if any tool call requires confirmation before executing
      for (const call of response.functionCalls) {
        const toolName = call.name || "";
        const callArgs = (call.args || {}) as Record<string, any>;
        if (toolName === "create_support_ticket" && !confirmedTools.has(toolName)) {
          return {
            text: `I need your confirmation to create a support ticket.\n\nOrder: ${callArgs.orderId || "N/A"}\nIssue: ${callArgs.issue || "N/A"}\n\nDo you want me to proceed?`,
            toolHistory,
            pendingConfirmation: {
              toolName,
              args: callArgs,
            },
          };
        }
      }

      if (response.candidates?.[0]?.content) {
        contents.push(response.candidates[0].content);
      } else {
        contents.push({
          role: "model",
          parts: response.functionCalls.map((fc: any) => ({ functionCall: fc })),
        });
      }

      const responseParts: any[] = [];

      for (const call of response.functionCalls) {
        const toolName = call.name || "";
        const callArgs = (call.args || {}) as Record<string, any>;

        try {
          const result = await this.mcpClient.callTool({
            name: toolName,
            arguments: callArgs,
          });

          const content = (result.content as Array<{ type: string; text?: string }>) || [];
          const resultText = content
            .filter((c) => c.type === "text" && typeof c.text === "string")
            .map((c) => c.text!)
            .join("\n") || JSON.stringify(result.content);

          toolHistory.push({
            name: toolName,
            arguments: callArgs,
            result: resultText,
            isError: Boolean(result.isError),
            timestamp: new Date().toISOString(),
          });

          responseParts.push({
            functionResponse: {
              name: toolName,
              response: { result: resultText },
              ...(call.id ? { id: call.id } : {}),
            },
          });
        } catch (error: any) {
          toolHistory.push({
            name: toolName,
            arguments: callArgs,
            result: `Error: ${error.message}`,
            isError: true,
            timestamp: new Date().toISOString(),
          });
          responseParts.push({
            functionResponse: {
              name: toolName,
              response: { error: error.message },
              ...(call.id ? { id: call.id } : {}),
            },
          });
        }
      }

      if (responseParts.length > 0) {
        contents.push({
          role: "user",
          parts: responseParts,
        });
      }
    }

    return {
      text: "I am sorry, I could not complete your request within the allowed steps. Please try rephrasing.",
      toolHistory,
      pendingConfirmation: null,
    };
  }

  async close() {
    await this.mcpClient.close();
  }
}
