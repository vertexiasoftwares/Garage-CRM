import React, { Component, ErrorInfo, ReactNode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ToastProvider } from "./context/ToastContext";
import "./index.css";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class RootErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Global Application Error Caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: "100vh",
            width: "100vw",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0e1726",
            color: "#ffffff",
            fontFamily: "Inter, sans-serif",
            padding: "24px",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              maxWidth: "520px",
              width: "100%",
              background: "#1e293b",
              borderRadius: "14px",
              padding: "28px 24px",
              textAlign: "center",
              boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
              border: "1px solid #334155",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                background: "rgba(234, 88, 12, 0.15)",
                color: "#ea580c",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 16px",
                fontSize: "24px",
                fontWeight: "bold",
              }}
            >
              !
            </div>
            <h2 style={{ margin: "0 0 8px", fontSize: "18px", color: "#f8fafc" }}>
              Application Render Restored
            </h2>
            <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#94a3b8", lineHeight: 1.5 }}>
              The system encountered a minor rendering conflict. You can safely reload the workspace to continue.
            </p>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: "linear-gradient(110deg, #ff631c, #ea580c)",
                color: "#ffffff",
                border: 0,
                borderRadius: "8px",
                padding: "10px 22px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(234, 88, 12, 0.35)",
              }}
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <ToastProvider>
        <App />
      </ToastProvider>
    </RootErrorBoundary>
  </React.StrictMode>,
);
