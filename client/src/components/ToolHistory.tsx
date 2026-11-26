import type { ToolCall } from "../App";

export default function ToolHistory({ history }: { history: ToolCall[] }) {
  return (
    <div
      style={{
        width: 380,
        borderLeft: "1px solid #1e293b",
        background: "#0b1120",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid #1e293b",
          fontWeight: 600,
          fontSize: 14,
        }}
      >
        Tool Execution History
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
        {history.length === 0 && (
          <p style={{ color: "#64748b", fontSize: 13, padding: 8 }}>
            No tools executed yet. Ask about an order to see tool calls here.
          </p>
        )}
        {history.map((tool, i) => (
          <div
            key={i}
            style={{
              marginBottom: 12,
              padding: 12,
              background: tool.isError ? "#1c1017" : "#111827",
              borderRadius: 8,
              border: `1px solid ${tool.isError ? "#7f1d1d" : "#1e293b"}`,
              fontSize: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  color: tool.isError ? "#f87171" : "#60a5fa",
                }}
              >
                {tool.name}
              </span>
              <span style={{ color: "#64748b", fontSize: 11 }}>
                {new Date(tool.timestamp).toLocaleTimeString()}
              </span>
            </div>
            <div style={{ marginBottom: 6 }}>
              <span style={{ color: "#94a3b8" }}>Args: </span>
              <code style={{ color: "#fbbf24", fontSize: 11 }}>
                {JSON.stringify(tool.arguments)}
              </code>
            </div>
            <div>
              <span style={{ color: "#94a3b8" }}>Result: </span>
              <pre
                style={{
                  color: tool.isError ? "#fca5a5" : "#a7f3d0",
                  marginTop: 4,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontSize: 11,
                  lineHeight: 1.5,
                }}
              >
                {tool.result}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
