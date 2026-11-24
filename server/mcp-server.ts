import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const orders = JSON.parse(
  readFileSync(join(__dirname, "data/orders.json"), "utf-8").replace(/^\uFEFF/, "")
);
const policy = JSON.parse(
  readFileSync(join(__dirname, "data/policy.json"), "utf-8").replace(/^\uFEFF/, "")
);

const tickets: any[] = [];
let ticketCounter = 1;

const server = new McpServer({
  name: "customer-support-mcp",
  version: "1.0.0",
});

server.tool(
  "get_order_status",
  "Get the current status of an order by order ID",
  { orderId: z.string().describe("The order ID, e.g. ORD-1001") },
  async ({ orderId }) => {
    const order = orders[orderId];
    if (!order) {
      return {
        content: [
          {
            type: "text",
            text: `Order "${orderId}" not found. Please check the order ID and try again.`,
          },
        ],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(order, null, 2) }],
    };
  }
);

server.tool(
  "get_return_policy",
  "Get the store return and refund policy",
  {},
  async () => {
    return {
      content: [
        { type: "text", text: JSON.stringify(policy.returnPolicy, null, 2) },
      ],
    };
  }
);

server.tool(
  "create_support_ticket",
  "Create a support ticket for an order issue. Requires user confirmation before execution.",
  {
    orderId: z.string().describe("The order ID"),
    issue: z.string().describe("Description of the issue"),
  },
  async ({ orderId, issue }) => {
    const order = orders[orderId];
    if (!order) {
      return {
        content: [
          {
            type: "text",
            text: `Cannot create ticket: Order "${orderId}" not found.`,
          },
        ],
        isError: true,
      };
    }
    const ticket = {
      ticketId: `TKT-${String(ticketCounter++).padStart(4, "0")}`,
      orderId,
      issue,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    tickets.push(ticket);
    return {
      content: [
        {
          type: "text",
          text: `Support ticket created successfully:\n${JSON.stringify(ticket, null, 2)}`,
        },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Customer Support MCP Server running on stdio");
}

main().catch(console.error);
