# AI Customer Support Agent with MCP (Model Context Protocol)

An intelligent, AI-powered customer support application that understands customer inquiries and executes actions via external tools using the **Model Context Protocol (MCP)** and **Google Gemini 2.0**.

---

## 🚀 Overview & Key Highlights

This project demonstrates how to connect modern Large Language Models (LLMs) to backend business logic and databases via a standardized protocol (**MCP - Model Context Protocol**).

- **Autonomous Tool Calling**: Gemini dynamically decides which tool to call based on the user's intent.
- **Human-in-the-Loop (HITL) Safety Confirmation**: Destructive or critical actions (like creating a support ticket) pause execution and require explicit user approval via interactive UI controls.
- **Real-time Tool Execution History**: A dedicated sidebar provides complete transparency into all tool calls, arguments, outputs, timestamps, and error states.
- **Graceful Error Handling**: Handles missing order IDs, malformed inputs, and non-existent orders cleanly with helpful suggestions.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite | Modern, reactive chat interface with a tool execution log sidebar |
| **Backend** | Node.js, Express 5, TypeScript, tsx | REST API bridge connecting the frontend to the AI Agent |
| **AI Engine** | Google Gemini (`gemini-2.0-flash`) | Reasoning engine with native function/tool calling |
| **Protocol** | Model Context Protocol (`@modelcontextprotocol/sdk`) | Stdio-based client-server protocol exposing structured tools |
| **Data Source**| JSON Demo Data | Lightweight mock storage for e-commerce orders, return policies, and tickets |

---

## 🏛️ System Architecture & Workflow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as React Client (Port 3000)
    participant Backend as Express Server (Port 3001)
    participant Agent as Support Agent (Gemini API)
    participant MCP as MCP Server (Stdio)
    participant DB as JSON Data Store

    User->>Frontend: "Where is my order ORD-1001?"
    Frontend->>Backend: POST /api/chat { message }
    Backend->>Agent: agent.chat(message)
    Agent->>Agent: Gemini decides to call get_order_status
    Agent->>MCP: mcpClient.callTool("get_order_status", { orderId: "ORD-1001" })
    MCP->>DB: Query orders.json
    DB-->>MCP: Order Details
    MCP-->>Agent: Tool Result JSON
    Agent->>Agent: Gemini synthesizes natural response
    Agent-->>Backend: Final Answer + Tool Execution History
    Backend-->>Frontend: JSON Response
    Frontend-->>User: Displays assistant reply & logs tool execution
```

---

## 🛡️ Human-in-the-Loop (HITL) Confirmation Flow

When an action carries business impact (e.g., creating a support ticket), the agent halts automatic execution and asks for confirmation:

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as React Client
    participant Backend as Express Server
    participant Agent as Gemini Agent

    User->>Frontend: "My headphones (ORD-1001) arrived broken. Open a ticket."
    Frontend->>Backend: POST /api/chat
    Backend->>Agent: agent.chat()
    Agent-->>Backend: Intercepts `create_support_ticket` -> Returns pendingConfirmation
    Backend-->>Frontend: { confirmId: "confirm-...", pendingConfirmation: { args: { orderId, issue } } }
    Frontend-->>User: Renders yellow Confirmation Banner with "Confirm" and "Cancel" buttons
    
    User->>Frontend: Clicks "Confirm"
    Frontend->>Backend: POST /api/chat { confirmTool: confirmId }
    Backend->>Agent: agent.chat(..., confirmedTools)
    Agent->>Agent: Executes create_support_ticket via MCP
    Agent-->>Backend: Ticket created with ID (e.g. TKT-0001)
    Backend-->>Frontend: Confirmed response
    Frontend-->>User: "Support ticket created successfully!"
```

---

## 🔧 MCP Tools Specification

The MCP server (`server/mcp-server.ts`) exposes three distinct tools:

1. **`get_order_status(orderId: string)`**
   - Retrieves the shipping status, estimated delivery date, courier, and tracking number for an order.
   - Gracefully reports when an order ID does not exist.

2. **`get_return_policy()`**
   - Fetches the store's return window, required item condition, refund method, processing timeline, and exceptions.

3. **`create_support_ticket(orderId: string, issue: string)`**
   - Generates a unique support ticket ID (`TKT-XXXX`) and attaches it to the specified order.
   - Enforces user confirmation before dispatch.

---

## 📦 Project Structure

```
support-agent-mcp/
├── client/                     # React + Vite Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat.tsx        # Chat messages list & input box
│   │   │   └── ToolHistory.tsx # Live MCP tool execution inspector
│   │   ├── App.tsx             # Main container & confirmation modal state
│   │   └── main.tsx            # React application entry point
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts          # Vite configuration with /api proxy to port 3001
├── server/                     # Backend and MCP Server
│   ├── data/
│   │   ├── orders.json         # Mock order records
│   │   └── policy.json         # Store return & refund policies
│   ├── agent.ts                # SupportAgent class, Gemini API & MCP client logic
│   ├── index.ts                # Express REST API endpoints (/api/chat, /api/health)
│   └── mcp-server.ts           # MCP Server exposing tools over stdio
├── .env.example                # Template for environment variables
├── package.json                # Project scripts and dependencies
├── tsconfig.json               # Backend TypeScript configuration
└── README.md                   # Full documentation
```

---

## ⚡ Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher, v20+ recommended)
- A [Google Gemini API Key](https://aistudio.google.com/)

### 2. Installation
Clone the repository and install dependencies for both backend and frontend:

```bash
# Install root (server) dependencies
npm install

# Install frontend dependencies
cd client && npm install && cd ..
```

### 3. Environment Configuration
Create a `.env` file in the root directory:

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3001
GEMINI_MODEL=gemini-2.0-flash
```

### 4. Running the Application
Start both the backend and frontend concurrently with a single command:

```bash
npm run dev
```

- **Frontend:** [http://localhost:3000](http://localhost:3000)
- **Backend API:** [http://localhost:3001](http://localhost:3001)

You can also run them independently if desired:
- Backend only: `npm run dev:server`
- Frontend only: `npm run dev:client`

---

## 🧪 Testing Prompts & Scenarios

| Scenario | Sample Prompt | Expected Behavior |
| :--- | :--- | :--- |
| **Check Order Status** | *"What is the status of my order ORD-1001?"* | AI calls `get_order_status` and returns FedEx tracking details. Tool call appears in the right sidebar. |
| **Inquire Return Policy** | *"Can I return an item after 20 days?"* | AI calls `get_return_policy` and confirms the 30-day window policy. |
| **Create Ticket (Confirmation)** | *"Order ORD-1002 was damaged during shipping. Please create a ticket."* | AI prompts for confirmation. The UI presents an action banner with **Confirm** and **Cancel** buttons. |
| **Invalid Order ID** | *"Check order status for ORD-9999"* | Tool gracefully returns an error: `"Order 'ORD-9999' not found"`. AI politely advises the user to recheck the ID. |
| **Combined Query** | *"Can I return my order ORD-1003 and what is its status?"* | AI coordinates multiple tool calls (`get_order_status` + `get_return_policy`) and provides a unified response. |

---

## 📋 Deliverables Checklist
- [x] Working React Application with responsive chat and tool inspector
- [x] Node.js Express Backend connected with Gemini 2.0 Flash
- [x] Model Context Protocol (MCP) Server with 3 registered tools
- [x] Human-in-the-loop confirmation flow for sensitive operations
- [x] Real-time tool execution history log showing parameters, outcomes, and timestamps
- [x] Graceful error handling for missing data and invalid inputs
- [x] Comprehensive README with architectural diagrams and setup instructions
