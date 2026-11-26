import type { RefObject } from "react";
import type { Message } from "../App";

interface Props {
  messages: Message[];
  loading: boolean;
  input: string;
  setInput: (v: string) => void;
  onSend: () => void;
  bottomRef: RefObject<HTMLDivElement | null>;
}

export default function Chat({
  messages,
  loading,
  input,
  setInput,
  onSend,
  bottomRef,
}: Props) {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              marginBottom: 16,
              display: "flex",
              justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
            }}
          >
            <div
              style={{
                maxWidth: "75%",
                padding: "12px 16px",
                borderRadius: 12,
                background: msg.role === "user" ? "#2563eb" : "#1e293b",
                whiteSpace: "pre-wrap",
                lineHeight: 1.6,
                fontSize: 14,
              }}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ color: "#94a3b8", fontSize: 14, padding: 8 }}>
            Agent is thinking...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div
        style={{
          padding: 16,
          borderTop: "1px solid #1e293b",
          display: "flex",
          gap: 8,
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !loading && onSend()}
          placeholder="Type your message..."
          disabled={loading}
          style={{
            flex: 1,
            padding: "12px 16px",
            borderRadius: 8,
            border: "1px solid #334155",
            background: "#0f172a",
            color: "#e2e8f0",
            fontSize: 14,
            outline: "none",
          }}
        />
        <button
          onClick={onSend}
          disabled={loading || !input.trim()}
          style={{
            padding: "12px 24px",
            borderRadius: 8,
            border: "none",
            background: loading ? "#334155" : "#2563eb",
            color: "#fff",
            fontWeight: 600,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 14,
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
