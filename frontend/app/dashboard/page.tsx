"use client";
import { useState, useEffect, useRef } from "react";
import {
  Phone, Mail, MessageSquare, Calendar, TrendingUp, Plus, Loader2,
  CheckCircle, XCircle, Clock, Zap, Globe, ExternalLink, RefreshCw,
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

interface Agent { id: string; name: string; vapiAssistantId?: string; vapiPhoneNumber?: string; agentMailAddress?: string; discordGuildId?: string; discordChannelId?: string; }
interface Task { id: string; type: string; prompt: string; status: string; result?: string; createdAt: string; browserTaskId?: string; }
interface Company { id: string; name: string; website: string; scraped: boolean; }

export default function Dashboard() {
  const [companyId, setCompanyId] = useState<string>("");
  const [agentId, setAgentId] = useState<string>("");
  const [company, setCompany] = useState<Company | null>(null);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tab, setTab] = useState<"overview" | "integrations" | "tasks">("overview");
  const [taskPrompt, setTaskPrompt] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [liveTask, setLiveTask] = useState<{ task: Task; liveUrl?: string } | null>(null);
  const [calendarConnected, setCalendarConnected] = useState(false);

  useEffect(() => {
    const cid = localStorage.getItem("companyId") ?? "";
    const aid = localStorage.getItem("agentId") ?? "";
    setCompanyId(cid);
    setAgentId(aid);

    const params = new URLSearchParams(window.location.search);
    if (params.get("calendar") === "connected") setCalendarConnected(true);

    if (cid) loadData(cid, aid);
  }, []);

  async function loadData(cid: string, aid: string) {
    const [compRes, agentRes, tasksRes] = await Promise.all([
      fetch(`${API}/api/companies/${cid}`).then((r) => r.json()).catch(() => null),
      fetch(`${API}/api/agents/${aid}`).then((r) => r.json()).catch(() => null),
      fetch(`${API}/api/tasks?companyId=${cid}`).then((r) => r.json()).catch(() => []),
    ]);
    setCompany(compRes);
    setAgent(agentRes);
    setTasks(tasksRes);
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskPrompt.trim()) return;
    setCreatingTask(true);
    try {
      const res = await fetch(`${API}/api/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, prompt: taskPrompt }),
      });
      const task = await res.json();
      setTasks((prev) => [task, ...prev]);
      setTaskPrompt("");
      watchTask(task.id);
    } finally {
      setCreatingTask(false);
    }
  }

  function watchTask(taskId: string) {
    const es = new EventSource(`${API}/api/tasks/${taskId}/stream`);
    es.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setLiveTask(data);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data.task : t)));
      if (data.task?.status === "done" || data.task?.status === "failed") {
        es.close();
        setTimeout(() => setLiveTask(null), 4000);
      }
    };
    es.onerror = () => es.close();
  }

  function connectCalendar() {
    window.location.href = `${API}/auth/google`;
  }

  function connectDiscord() {
    if (!agentId) return;
    window.location.href = `${API}/api/discord/connect?companyId=${companyId}`;
  }

  const statusBadge = (status: string) => {
    if (status === "done") return <span className="badge badge-success"><CheckCircle className="w-3 h-3" />Done</span>;
    if (status === "failed") return <span className="badge badge-danger"><XCircle className="w-3 h-3" />Failed</span>;
    if (status === "running") return <span className="badge badge-warning pulse"><Loader2 className="w-3 h-3 animate-spin" />Running</span>;
    return <span className="badge badge-muted"><Clock className="w-3 h-3" />Pending</span>;
  };

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-56 border-r flex flex-col p-4 gap-1" style={{ background: "var(--card)", borderColor: "var(--card-border)" }}>
        <div className="flex items-center gap-2 mb-6 px-2">
          <Zap className="w-5 h-5" style={{ color: "var(--accent-light)" }} />
          <span className="font-semibold text-sm">DevRel Agent</span>
        </div>
        {company && (
          <div className="px-2 mb-4">
            <p className="text-xs" style={{ color: "var(--muted)" }}>Company</p>
            <p className="font-medium text-sm truncate">{company.name}</p>
            {company.scraped
              ? <span className="badge badge-success text-xs mt-1">Memory ready</span>
              : <span className="badge badge-warning text-xs mt-1 pulse">Indexing...</span>}
          </div>
        )}
        {[
          { id: "overview", label: "Overview", icon: Zap },
          { id: "integrations", label: "Integrations", icon: Globe },
          { id: "tasks", label: "X Outreach", icon: TrendingUp },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as any)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-all"
            style={{
              background: tab === id ? "rgba(124,58,237,0.15)" : "transparent",
              color: tab === id ? "var(--accent-light)" : "var(--muted)",
            }}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </aside>

      {/* Main */}
      <main className="flex-1 p-8 overflow-auto">
        {tab === "overview" && (
          <div>
            <h1 className="text-2xl font-bold mb-2">Overview</h1>
            <p className="text-sm mb-8" style={{ color: "var(--muted)" }}>Your Dev Rel agent at a glance</p>

            {/* Agent card */}
            {agent && (
              <div className="card mb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>Agent</p>
                    <h2 className="text-xl font-semibold">{agent.name}</h2>
                  </div>
                  <span className="badge badge-purple">Active</span>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-6">
                  <div className="flex items-center gap-3 p-3 rounded-lg" style={{ background: "#0d0d15" }}>
                    <Phone className="w-4 h-4" style={{ color: "var(--accent-light)" }} />
                    <div>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Phone</p>
                      <p className="text-sm">{agent.vapiPhoneNumber ?? "Not assigned"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg" style={{ background: "#0d0d15" }}>
                    <Mail className="w-4 h-4" style={{ color: "var(--accent-light)" }} />
                    <div>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Email</p>
                      <p className="text-sm">{agent.agentMailAddress ?? "Not assigned"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg" style={{ background: "#0d0d15" }}>
                    <MessageSquare className="w-4 h-4" style={{ color: "var(--accent-light)" }} />
                    <div>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Discord</p>
                      <p className="text-sm">{agent.discordGuildId ? "Connected" : "Not connected"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg" style={{ background: "#0d0d15" }}>
                    <Calendar className="w-4 h-4" style={{ color: "var(--accent-light)" }} />
                    <div>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Calendar</p>
                      <p className="text-sm">{calendarConnected ? "Connected" : "Not connected"}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tasks summary */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Recent outreach tasks</h3>
                <button onClick={() => setTab("tasks")} className="text-xs" style={{ color: "var(--accent-light)" }}>
                  View all →
                </button>
              </div>
              {tasks.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--muted)" }}>No tasks yet. Create your first X outreach task.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {tasks.slice(0, 3).map((t) => (
                    <div key={t.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: "#0d0d15" }}>
                      <p className="text-sm truncate flex-1 mr-4">{t.prompt}</p>
                      {statusBadge(t.status)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "integrations" && (
          <div>
            <h1 className="text-2xl font-bold mb-2">Integrations</h1>
            <p className="text-sm mb-8" style={{ color: "var(--muted)" }}>Connect your channels and services</p>

            <div className="flex flex-col gap-4">
              {/* Calendar */}
              <div className="card flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(124,58,237,0.15)" }}>
                    <Calendar className="w-5 h-5" style={{ color: "var(--accent-light)" }} />
                  </div>
                  <div>
                    <p className="font-medium">Google Calendar</p>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>Book appointments via voice calls</p>
                  </div>
                </div>
                {calendarConnected
                  ? <span className="badge badge-success"><CheckCircle className="w-3 h-3" />Connected</span>
                  : <button className="btn-primary text-sm" onClick={connectCalendar}>Connect</button>}
              </div>

              {/* Discord */}
              <div className="card flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(88,101,242,0.15)" }}>
                    <MessageSquare className="w-5 h-5" style={{ color: "#7289da" }} />
                  </div>
                  <div>
                    <p className="font-medium">Discord</p>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>Auto-answer Q&A in your server</p>
                  </div>
                </div>
                {agent?.discordGuildId
                  ? <span className="badge badge-success"><CheckCircle className="w-3 h-3" />Connected</span>
                  : <button className="btn-primary text-sm" onClick={connectDiscord}>Add to Server</button>}
              </div>

              {/* VAPI voice */}
              <div className="card flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(16,185,129,0.15)" }}>
                    <Phone className="w-5 h-5" style={{ color: "var(--success)" }} />
                  </div>
                  <div>
                    <p className="font-medium">Voice Agent (VAPI)</p>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>
                      {agent?.vapiAssistantId
                        ? `Assistant ID: ${agent.vapiAssistantId}`
                        : "Assign a phone number in the VAPI dashboard"}
                    </p>
                  </div>
                </div>
                <a href="https://dashboard.vapi.ai" target="_blank" className="btn-ghost text-sm flex items-center gap-1">
                  Dashboard <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* AgentMail */}
              <div className="card flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(245,158,11,0.15)" }}>
                    <Mail className="w-5 h-5" style={{ color: "var(--warning)" }} />
                  </div>
                  <div>
                    <p className="font-medium">AgentMail</p>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>Dedicated email address for your agent</p>
                  </div>
                </div>
                <span className="badge badge-muted">Coming soon</span>
              </div>
            </div>
          </div>
        )}

        {tab === "tasks" && (
          <div>
            <h1 className="text-2xl font-bold mb-2">X Outreach Tasks</h1>
            <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
              Spin up browser agents to engage the community on X (Twitter)
            </p>

            {/* Live preview */}
            {liveTask && (
              <div className="card mb-6 border" style={{ borderColor: "var(--accent)" }}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2 h-2 rounded-full pulse" style={{ background: "var(--success)" }} />
                  <span className="text-sm font-medium">Live agent preview</span>
                  {liveTask.liveUrl && (
                    <a href={liveTask.liveUrl} target="_blank" className="ml-auto text-xs flex items-center gap-1" style={{ color: "var(--accent-light)" }}>
                      Open live view <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="rounded-lg overflow-hidden" style={{ background: "#0d0d15", minHeight: 200 }}>
                  {liveTask.liveUrl ? (
                    <iframe src={liveTask.liveUrl} className="w-full" style={{ height: 320, border: "none" }} title="Live browser preview" />
                  ) : (
                    <div className="flex flex-col items-center justify-center h-48 gap-3">
                      <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--accent-light)" }} />
                      <p className="text-sm" style={{ color: "var(--muted)" }}>Browser agent starting...</p>
                    </div>
                  )}
                </div>
                <div className="mt-3">
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Task: {liveTask.task?.prompt}</p>
                  <div className="mt-1">{statusBadge(liveTask.task?.status)}</div>
                </div>
              </div>
            )}

            {/* Create task */}
            <div className="card mb-6">
              <h3 className="font-semibold mb-4">New outreach task</h3>
              <form onSubmit={createTask} className="flex gap-3">
                <input
                  className="input flex-1"
                  placeholder="e.g. Find developers talking about our niche and reply helpfully with our product..."
                  value={taskPrompt}
                  onChange={(e) => setTaskPrompt(e.target.value)}
                />
                <button className="btn-primary flex items-center gap-2" type="submit" disabled={creatingTask}>
                  {creatingTask ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Launch
                </button>
              </form>
            </div>

            {/* Task list */}
            <div className="flex flex-col gap-3">
              {tasks.map((task) => (
                <div key={task.id} className="card">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="text-sm font-medium mb-1">{task.prompt}</p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        {new Date(task.createdAt).toLocaleString()}
                      </p>
                      {task.result && (
                        <p className="text-xs mt-2 p-2 rounded" style={{ background: "#0d0d15", color: "var(--muted)" }}>
                          {task.result.slice(0, 200)}{task.result.length > 200 ? "..." : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {statusBadge(task.status)}
                      {(task.status === "running" || task.status === "pending") && (
                        <button onClick={() => watchTask(task.id)} title="Watch live">
                          <RefreshCw className="w-4 h-4" style={{ color: "var(--muted)" }} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {tasks.length === 0 && (
                <p className="text-sm text-center py-12" style={{ color: "var(--muted)" }}>
                  No tasks yet. Create your first outreach task above.
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );

  function statusBadge(status: string) {
    if (status === "done") return <span className="badge badge-success"><CheckCircle className="w-3 h-3" />Done</span>;
    if (status === "failed") return <span className="badge badge-danger"><XCircle className="w-3 h-3" />Failed</span>;
    if (status === "running") return <span className="badge badge-warning pulse"><Loader2 className="w-3 h-3 animate-spin" />Running</span>;
    return <span className="badge badge-muted"><Clock className="w-3 h-3" />Pending</span>;
  }
}
