"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Zap, Globe, Brain, Phone, MessageSquare, TrendingUp } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<"form" | "loading" | "agent">("form");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [extraData, setExtraData] = useState("");
  const [agentName, setAgentName] = useState("");
  const [company, setCompany] = useState<any>(null);
  const [error, setError] = useState("");

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStep("loading");
    try {
      const res = await fetch(`${API}/api/companies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: companyName, website, extraData }),
      });
      const data = await res.json();
      setCompany(data.company);
      setStep("agent");
    } catch (err: any) {
      setError(err.message);
      setStep("form");
    }
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStep("loading");
    try {
      const res = await fetch(`${API}/api/agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company.id, name: agentName }),
      });
      const agent = await res.json();
      localStorage.setItem("companyId", company.id);
      localStorage.setItem("agentId", agent.id);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message);
      setStep("agent");
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Zap className="w-8 h-8" style={{ color: "var(--accent-light)" }} />
          <span className="text-2xl font-bold">DevRel Agent</span>
        </div>
        <p style={{ color: "var(--muted)" }} className="text-sm">
          AI-powered developer relations — voice, Discord, X outreach, and more
        </p>
      </div>

      {/* Feature pills */}
      <div className="flex flex-wrap gap-2 justify-center mb-10">
        {[
          { icon: Brain, label: "RAG Memory" },
          { icon: Phone, label: "Voice Agent" },
          { icon: MessageSquare, label: "Discord Q&A" },
          { icon: Globe, label: "Website Plugin" },
          { icon: TrendingUp, label: "X Outreach" },
        ].map(({ icon: Icon, label }) => (
          <span key={label} className="badge badge-purple">
            <Icon className="w-3 h-3" />
            {label}
          </span>
        ))}
      </div>

      {/* Card */}
      <div className="card w-full max-w-md">
        {step === "form" && (
          <>
            <h2 className="text-xl font-semibold mb-6">Set up your company</h2>
            <form onSubmit={handleOnboard} className="flex flex-col gap-4">
              <div>
                <label className="text-sm mb-1 block" style={{ color: "var(--muted)" }}>Company name *</label>
                <input
                  className="input"
                  placeholder="Acme Corp"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: "var(--muted)" }}>Website *</label>
                <input
                  className="input"
                  placeholder="https://acme.com"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: "var(--muted)" }}>
                  Extra context <span style={{ color: "var(--muted)", fontSize: "11px" }}>(optional — docs, FAQs, etc.)</span>
                </label>
                <textarea
                  className="input"
                  placeholder="Paste any extra docs, FAQs, or product info..."
                  rows={3}
                  value={extraData}
                  onChange={(e) => setExtraData(e.target.value)}
                  style={{ resize: "vertical" }}
                />
              </div>
              {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
              <button className="btn-primary mt-2" type="submit">
                Continue →
              </button>
            </form>
          </>
        )}

        {step === "loading" && (
          <div className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--accent-light)" }} />
            <p style={{ color: "var(--muted)" }}>
              {company ? "Creating your agent..." : "Creating company & starting website scrape..."}
            </p>
            <p className="text-xs text-center" style={{ color: "var(--muted)" }}>
              We're extracting your website content into memory in the background.
              This continues after you proceed.
            </p>
          </div>
        )}

        {step === "agent" && (
          <>
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-success">✓ Company created</span>
            </div>
            <h2 className="text-xl font-semibold mb-1 mt-3">Name your Dev Rel agent</h2>
            <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
              This will be their identity across voice calls, Discord, and email.
            </p>
            <form onSubmit={handleCreateAgent} className="flex flex-col gap-4">
              <div>
                <label className="text-sm mb-1 block" style={{ color: "var(--muted)" }}>Agent name *</label>
                <input
                  className="input"
                  placeholder="e.g. Aria, Dev, Max"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  required
                />
              </div>
              {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
              <button className="btn-primary mt-2" type="submit">
                Launch agent →
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
