"use client";

import { useMemo, useState } from "react";
import type { Messages } from "@/lib/i18n";
import type { AuthToken } from "@/lib/types";

export function TokensManager({
  initialTokens,
  messages,
  publicBaseUrl,
}: {
  initialTokens: AuthToken[];
  messages: Messages;
  publicBaseUrl: string;
}) {
  const [tokens, setTokens] = useState(initialTokens);
  const [name, setName] = useState("Cursor agent");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const mcpUrl = useMemo(() => `${publicBaseUrl.replace(/\/$/, "")}/api/mcp`, [publicBaseUrl]);

  const mcpConfig = useMemo(() => {
    const token = createdToken ?? "<YOUR_TOKEN>";
    return JSON.stringify(
      {
        mcpServers: {
          "santa-board": {
            url: mcpUrl,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        },
      },
      null,
      2,
    );
  }, [createdToken, mcpUrl]);

  async function createToken(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setCreatedToken(data.token);
    setTokens((list) => [
      {
        id: data.record.id,
        name: data.record.name,
        token_prefix: data.record.token_prefix,
        created_at: data.record.created_at,
        last_used_at: null,
      },
      ...list,
    ]);
    setCopied(false);
  }

  async function remove(id: string) {
    if (!confirm(messages.confirmDelete)) return;
    await fetch(`/api/tokens/${id}`, { method: "DELETE" });
    setTokens((list) => list.filter((t) => t.id !== id));
  }

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>{messages.createToken}</h2>
        <p className="lead">{messages.tokensSubtitle}</p>
        <p className="hint" style={{ marginBottom: "1rem" }}>
          {messages.tokenHint}
        </p>
        <p className="hint" style={{ marginBottom: "1rem" }}>
          {messages.mcpSetupHint}
        </p>
        <form className="form" onSubmit={createToken}>
          <label>
            {messages.tokenName}
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary">
            {messages.createToken}
          </button>
        </form>

        {createdToken ? (
          <div style={{ marginTop: "1.25rem" }}>
            <p className="hint">{messages.tokenCreated}</p>
            <div className="token-reveal">{createdToken}</div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.65rem" }}>
              <button type="button" className="btn" onClick={() => copy(createdToken)}>
                {copied ? messages.copied : messages.copy}
              </button>
            </div>
          </div>
        ) : null}

        <div style={{ marginTop: "1.5rem" }}>
          <div style={{ marginBottom: "0.45rem" }}>{messages.mcpUrl}</div>
          <div className="code-block">{mcpUrl}</div>
          <div style={{ margin: "1rem 0 0.45rem" }}>Cursor / Claude MCP config</div>
          <div className="code-block">{mcpConfig}</div>
        </div>
      </section>

      <section className="panel">
        <h2>{messages.navTokens}</h2>
        <div className="list" style={{ marginTop: "1rem" }}>
          {tokens.map((token) => (
            <div key={token.id} className="list-item">
              <div>
                <div>{token.name}</div>
                <div style={{ fontSize: "0.82rem", color: "rgba(238,243,238,0.6)" }}>
                  {messages.prefix}: {token.token_prefix}… · {messages.lastUsed}:{" "}
                  {token.last_used_at ?? messages.never}
                </div>
              </div>
              <button type="button" className="btn btn-danger" onClick={() => remove(token.id)}>
                {messages.delete}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
