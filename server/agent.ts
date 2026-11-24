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

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await this.ai.models.generateContent({
        model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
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

      if (!response.functionCalls || response.functionCalls.length === 0) {
        return {
          text: response.text ?? "",
          toolHistory,
          pendingConfirmation: null,
        };
      }

      contents.push({
        role: "model",
        parts: response.functionCalls.map((fc: any) => ({ functionCall: fc })),
      });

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

          contents.push({
            role: "user",
            parts: [
              {
                functionResponse: {
                  name: toolName,
                  response: { result: resultText },
                },
              },
            ],
          });
        } catch (error: any) {
          toolHistory.push({
            name: toolName,
            arguments: callArgs,
            result: `Error: ${error.message}`,
            isError: true,
            timestamp: new Date().toISOString(),
          });
          contents.push({
            role: "user",
            parts: [
              {
                functionResponse: {
                  name: toolName,
                  response: { error: error.message },
                },
              },
            ],
          });
        }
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
