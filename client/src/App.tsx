
import { useState, useRef, useEffect } from "react";
import Chat from "./components/Chat";
import ToolHistory from "./components/ToolHistory";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface ToolCall {
  name: string;
  arguments: any;
  result: string;
  isError: boolean;
  timestamp: string;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I am your customer support assistant. I can help you check order status, explain return policies, or create support tickets. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [toolHistory, setToolHistory] = useState<ToolCall[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text: string, confirm?: string) => {
    if (!text.trim() && !confirm) return;
    if (!confirm) {
      setMessages((prev) => [...prev, { role: "user", content: text }]);
      setInput("");
    }
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          ...(confirm ? { confirmTool: confirm } : {}),
        }),
      });
      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.text },
      ]);

      if (data.toolHistory?.length) {
        setToolHistory((prev) => [...prev, ...data.toolHistory]);
      }

      if (data.confirmId) {
        setConfirmId(data.confirmId);
        setPendingAction(data.pendingConfirmation);
      } else {
        setConfirmId(null);
        setPendingAction(null);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Network error. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!confirmId) return;
    setMessages((prev) => [
      ...prev,
      { role: "user", content: "Yes, please proceed." },
    ]);
    sendMessage("", confirmId);
  };

  const handleCancel = () => {
    setConfirmId(null);
    setPendingAction(null);
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "Understood. No action was taken." },
    ]);
  };

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <header
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid #1e293b",
            background: "#1e293b",
          }}
        >
          <h1 style={{ fontSize: 18, fontWeight: 600 }}>
            Customer Support Agent
          </h1>
        </header>

        <Chat
          messages={messages}
          loading={loading}
          input={input}
          setInput={setInput}
          onSend={() => sendMessage(input)}
          bottomRef={bottomRef}
        />

        {confirmId && pendingAction && (
          <div
            style={{
              padding: "16px 20px",
              background: "#1e293b",
              borderTop: "1px solid #f59e0b",
            }}
          >
            <p style={{ marginBottom: 12, color: "#fbbf24", fontWeight: 600 }}>
              Confirmation Required
            </p>
            <p style={{ fontSize: 14, marginBottom: 12 }}>
              Create support ticket for order <strong>{pendingAction.args.orderId}</strong>?
              <br />
              Issue: {pendingAction.args.issue}
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={handleConfirm}
                style={{
                  padding: "8px 20px",
                  background: "#22c55e",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Confirm
              </button>
              <button
                onClick={handleCancel}
                style={{
                  padding: "8px 20px",
                  background: "#475569",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <ToolHistory history={toolHistory} />
    </div>
  );
}