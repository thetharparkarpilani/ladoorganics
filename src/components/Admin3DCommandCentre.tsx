"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";

type AdminStats = {
  orders: number; revenue: number; openOrders: number; pendingOrders: number;
  products: number; inventory: number; bookings: number; customers: number;
  trend?: Array<{ day: string; revenue: number | string; orders: number | string }>;
};
type AgentSummary = {
  agents?: Array<{ agent_key: string; name: string; enabled: boolean; runtime_ready: boolean }>;
  tasks?: Array<{ id: string; title: string; status: string; assigned_agent_key: string; created_at: string }>;
  approvals?: Array<{ id: string; title: string; assigned_agent_key: string; requested_action: string; risk_level: string; created_at: string }>;
  activity?: Array<{ id: number; summary: string; agent_key: string | null; actor: string; created_at: string }>;
  summary?: { total: number; enabled: number; runtimeReady: number; pendingApprovals: number; queuedTasks: number };
};
type Department = { id: string; title: string; subtitle: string; href: string; icon: string; position: string; detail: string };

const departments: Department[] = [
  { id: "farm", title: "Farm & Dairy", subtitle: "Production · Quality", href: "/admin/operations", icon: "♧", position: "farm", detail: "Production records, dairy operations and quality workflows." },
  { id: "stock", title: "Warehouse", subtitle: "Products · Inventory", href: "/admin/inventory", icon: "▤", position: "stock", detail: "Product catalogue, stock quantities and inventory controls." },
  { id: "orders", title: "Dispatch", subtitle: "Orders · Delivery", href: "/admin/orders", icon: "⇢", position: "orders", detail: "Order queue, payment state and fulfilment operations." },
  { id: "customers", title: "Customer Courtyard", subtitle: "Customers · Support", href: "/admin/customers", icon: "♙", position: "customers", detail: "Customer records, enquiries and support conversations." },
  { id: "growth", title: "Growth Studio", subtitle: "Analytics · Marketing", href: "/admin/analytics", icon: "✧", position: "growth", detail: "Website performance, search insights and business trends." },
  { id: "finance", title: "Business Office", subtitle: "Revenue · Reports", href: "/admin/analytics", icon: "₹", position: "finance", detail: "Collected revenue and source-backed business reporting." },
  { id: "agents", title: "AI Operations", subtitle: "Central Manager · 15 agents", href: "/admin/agents", icon: "◉", position: "agents", detail: "Agent health, scheduled checks, approvals, tasks and audit activity." },
  { id: "compliance", title: "Quality & Compliance", subtitle: "Records · Documents", href: "/admin/operations", icon: "✓", position: "compliance", detail: "Operational records and compliance workspaces available to staff." },
];

const number = (value: number | undefined) => Number(value || 0).toLocaleString("en-IN");
const money = (value: number | undefined) => "₹" + number(value);

export default function Admin3DCommandCentre() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [agents, setAgents] = useState<AgentSummary | null>(null);
  const [selected, setSelected] = useState("farm");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    setError("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again to view live operations.");
      const headers = { "x-admin-token": token };
      const [statsResponse, agentsResponse] = await Promise.all([
        fetch("/api/admin/stats", { headers, cache: "no-store", credentials: "same-origin" }),
        fetch("/api/admin/agents", { headers, cache: "no-store", credentials: "same-origin" }),
      ]);
      if (!statsResponse.ok) throw new Error("Business metrics could not be loaded. Check your staff access.");
      const nextStats = await statsResponse.json() as AdminStats;
      const nextAgents = agentsResponse.ok ? await agentsResponse.json() as AgentSummary : null;
      setStats(nextStats);
      setAgents(nextAgents);
      setLastUpdated(new Date());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Live dashboard is temporarily unavailable.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(true), 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const activeDepartment = useMemo(
    () => departments.find((department) => department.id === selected) || departments[0],
    [selected],
  );
  const agentSummary = agents?.summary;
  const metrics = [
    { label: "Collected revenue", value: stats ? money(stats.revenue) : "—", note: "Paid orders only", icon: "₹" },
    { label: "Total orders", value: stats ? number(stats.orders) : "—", note: stats ? number(stats.openOrders) + " currently open" : "Awaiting data", icon: "▤" },
    { label: "Available stock units", value: stats ? number(stats.inventory) : "—", note: stats ? number(stats.products) + " active products" : "Awaiting data", icon: "◈" },
    { label: "Customers", value: stats ? number(stats.customers) : "—", note: "Registered customer accounts", icon: "♙" },
  ];

  return (
    <main className="lado-3d space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[var(--terracotta)]">Lado Organics · Owner workspace</p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-[var(--mud)] sm:text-4xl">Living Farm Command Centre</h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">Explore your business departments in an interactive isometric farm environment. Live figures are read from the existing admin services.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-bold">← Standard dashboard</Link>
          <button type="button" onClick={() => void refresh()} disabled={refreshing} className="rounded-xl bg-[var(--mud)] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{refreshing ? "Refreshing…" : "Refresh live data"}</button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Live business metrics">
        {metrics.map((metric) => (
          <article key={metric.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-[.16em] text-[var(--muted)]">{metric.label}</span><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#e9eddf] text-sm font-bold text-[#244b35]">{metric.icon}</span></div>
            <p className="mt-3 font-serif text-2xl font-bold text-[var(--mud)] sm:text-3xl">{loading ? "…" : metric.value}</p>
            <p className="mt-1 text-[10px] text-[var(--muted)]">{metric.note}</p>
          </article>
        ))}
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error} <Link href="/login?next=/admin/3d" className="ml-1 font-bold underline">Sign in</Link></div>}

      <section className="overflow-hidden rounded-[28px] border border-[#d9d2bd] bg-[linear-gradient(145deg,#f7f2e5,#e7e5d2_58%,#d5dfc6)] shadow-[0_24px_70px_rgba(47,48,37,.10)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7f896b]/20 bg-white/35 px-5 py-4">
          <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8c6548]">Interactive environment</p><h2 className="mt-1 font-serif text-xl font-bold text-[#294331]">The Lado Farm Estate</h2></div>
          <div className="flex items-center gap-2 text-[10px] font-semibold text-[#52624b]"><span className="h-2 w-2 rounded-full bg-[#64834f] shadow-[0_0_0_4px_rgba(100,131,79,.14)]" />{lastUpdated ? "Live connection · updated " + lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Connecting to live data"}</div>
        </div>

        <div className="lado-world-wrap">
          <div className="lado-world" role="group" aria-label="Select a business department in the 3D farm">
            <div className="world-sky"><span className="world-sun" /><span className="world-cloud cloud-a" /><span className="world-cloud cloud-b" /></div>
            <div className="world-hill hill-back" /><div className="world-hill hill-front" />
            <div className="world-path" />
            <div className="world-water" />
            <div className="world-tree tree-a">♣</div><div className="world-tree tree-b">♣</div><div className="world-tree tree-c">♣</div>
            <div className="world-fence fence-a" /><div className="world-fence fence-b" />
            {departments.map((department) => (
              <button key={department.id} type="button" aria-pressed={selected === department.id} onClick={() => setSelected(department.id)} className={"world-building " + department.position + (selected === department.id ? " is-selected" : "")}>
                <span className="building-roof" /><span className="building-body"><span className="building-icon">{department.icon}</span></span>
                <span className="building-label"><strong>{department.title}</strong><small>{department.subtitle}</small></span>
              </button>
            ))}
            <span className="world-sign">LADO ORGANICS · PILANI</span>
          </div>
        </div>

        <div className="grid gap-4 border-t border-[#7f896b]/20 bg-white/45 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#9b6547]">Selected department</p><h3 className="mt-1 font-serif text-xl font-bold text-[#294331]">{activeDepartment.title}</h3><p className="mt-1 max-w-xl text-xs leading-relaxed text-[#59634e]">{activeDepartment.detail}</p></div>
          <Link href={activeDepartment.href} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#244b35] px-6 text-xs font-bold text-white transition hover:bg-[#173d2d]">Open workspace ↗</Link>
        </div>
      </section>


      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Business intelligence</p><h2 className="mt-1 font-serif text-xl font-bold text-[var(--mud)]">14-day revenue pulse</h2></div><span className="text-[10px] text-[var(--muted)]">Paid orders · INR</span></div>
          {stats?.trend?.length ? <div className="mt-5 flex h-36 items-end gap-1.5" role="img" aria-label="Daily collected revenue over the last 14 days">
            {stats.trend.map((day) => { const value = Number(day.revenue || 0); const max = Math.max(1, ...stats.trend!.map((item) => Number(item.revenue || 0))); return <div key={day.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={day.day + ": " + money(value)}><span className="w-full rounded-t-md bg-[#78916a] transition-all" style={{ height: Math.max(3, (value / max) * 100) + "%" }} /><span className="text-[8px] text-[var(--muted)]">{day.day.split(" ")[0]}</span></div>; })}
          </div> : <p className="mt-5 rounded-xl bg-[var(--bg)] p-4 text-xs text-[var(--muted)]">Revenue trend will appear when the admin analytics service returns daily order data.</p>}
          <p className="mt-3 text-[10px] text-[var(--muted)]">This is a historical view of recorded paid orders, not a forecast.</p>
        </article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Agent operations</p><h2 className="mt-1 font-serif text-xl font-bold text-[var(--mud)]">Central Manager pulse</h2></div><Link href="/admin/agents" className="text-[10px] font-bold text-[var(--terracotta)] underline">Full control centre ↗</Link></div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[var(--bg)] p-3"><p className="text-[9px] text-[var(--muted)]">Queued</p><p className="mt-1 text-xl font-bold text-[var(--mud)]">{number(agentSummary?.queuedTasks)}</p></div>
            <div className="rounded-xl bg-[var(--bg)] p-3"><p className="text-[9px] text-[var(--muted)]">Approvals</p><p className="mt-1 text-xl font-bold text-[var(--mud)]">{number(agentSummary?.pendingApprovals)}</p></div>
            <div className="rounded-xl bg-[var(--bg)] p-3"><p className="text-[9px] text-[var(--muted)]">Enabled</p><p className="mt-1 text-xl font-bold text-[var(--mud)]">{number(agentSummary?.enabled)}</p></div>
          </div>
          <div className="mt-4 space-y-3">
            {agents?.activity?.slice(0, 4).map((item) => <div key={item.id} className="border-b border-[var(--border)] pb-2 last:border-0"><p className="text-xs font-semibold text-[var(--mud)]">{item.summary}</p><p className="mt-1 text-[9px] text-[var(--muted)]">{item.agent_key || "Central Manager"} · {new Date(item.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</p></div>)}
            {!agents?.activity?.length && <p className="rounded-xl bg-[var(--bg)] p-3 text-xs text-[var(--muted)]">No recent agent activity is recorded yet.</p>}
          </div>
          {Boolean(agents?.approvals?.length) && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{agents!.approvals!.length} approval request(s) await owner review. Review them in the full agent control centre.</p>}
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Operations map</p><h2 className="mt-1 font-serif text-xl font-bold text-[var(--mud)]">Department shortcuts</h2></div><span className="text-[10px] text-[var(--muted)]">8 workspaces</span></div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {departments.map((department) => <button key={department.id} type="button" onClick={() => setSelected(department.id)} className={"rounded-xl border p-3 text-left transition " + (selected === department.id ? "border-[#8b9a70] bg-[#edf0e4]" : "border-[var(--border)] hover:bg-[var(--bg)]")}><span className="text-lg text-[#54734b]">{department.icon}</span><span className="mt-2 block text-xs font-bold text-[var(--mud)]">{department.title}</span><span className="mt-1 block text-[9px] text-[var(--muted)]">{department.subtitle}</span></button>)}
          </div>
        </article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Autonomous operations</p><h2 className="mt-1 font-serif text-xl font-bold text-[var(--mud)]">AI Operations</h2></div><span className="text-xl text-[#54734b]">◉</span></div>
          {agentSummary ? <div className="mt-4 grid grid-cols-2 gap-2">{[["Agents", agentSummary.total],["Enabled",agentSummary.enabled],["Runtime ready",agentSummary.runtimeReady],["Approvals",agentSummary.pendingApprovals]].map(([label,value])=><div key={label} className="rounded-xl bg-[var(--bg)] p-3"><p className="text-[9px] text-[var(--muted)]">{label}</p><p className="mt-1 text-xl font-bold text-[var(--mud)]">{number(Number(value))}</p></div>)}</div> : <p className="mt-4 rounded-xl bg-[var(--bg)] p-3 text-xs text-[var(--muted)]">Agent status is unavailable for this session. Open the agent console for its detailed status.</p>}
          <Link href="/admin/agents" className="mt-4 inline-flex text-xs font-bold text-[var(--terracotta)] underline">Open 16-agent control centre ↗</Link>
        </article>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/admin/automations" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#8b9a70]"><span className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Automation engine</span><strong className="mt-1 block text-sm text-[var(--mud)]">Open Workflow Studio ↗</strong><span className="mt-1 block text-[10px] text-[var(--muted)]">Build deterministic daily checks and owner-review rules.</span></Link>
        <Link href="/admin/system" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#8b9a70]"><span className="text-[9px] font-bold uppercase tracking-[.18em] text-[var(--terracotta)]">Infrastructure</span><strong className="mt-1 block text-sm text-[var(--mud)]">Open System Health ↗</strong><span className="mt-1 block text-[10px] text-[var(--muted)]">Inspect database and integration configuration status.</span></Link>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--muted)]"><span>Live refresh interval: 30 seconds · Source: authenticated admin APIs</span><span>3D scene is CSS-rendered for lightweight device support; no external 3D or AI API required.</span></footer>

      <style jsx>{`
        .lado-world-wrap{padding:clamp(12px,3vw,34px);overflow:hidden}
        .lado-world{position:relative;isolation:isolate;height:clamp(440px,58vw,650px);max-height:680px;min-width:0;overflow:hidden;border:1px solid rgba(74,91,60,.14);border-radius:22px;background:linear-gradient(180deg,#e9e5d1 0%,#dce4cf 54%,#c2d0ac 100%);perspective:1100px}
        .world-sky{position:absolute;inset:0 0 45%;background:linear-gradient(180deg,#e9e5d1,#dbe3cf)}
        .world-sun{position:absolute;right:15%;top:13%;width:clamp(48px,7vw,82px);aspect-ratio:1;border-radius:50%;background:#f7df9e;box-shadow:0 0 48px #f2d99b}
        .world-cloud{position:absolute;width:100px;height:22px;border-radius:50px;background:rgba(255,255,255,.42);filter:blur(2px)}
        .cloud-a{top:27%;left:14%}.cloud-b{top:45%;right:30%;transform:scale(.7)}
        .world-hill{position:absolute;z-index:-1;bottom:22%;width:85%;height:30%;border-radius:50%;background:#a8b993}
        .hill-back{left:-18%;transform:rotate(-8deg)}.hill-front{right:-24%;bottom:19%;background:#91aa7c;transform:rotate(9deg)}
        .world-path{position:absolute;z-index:0;left:37%;bottom:-27%;width:27%;height:74%;border-radius:50%;background:linear-gradient(90deg,#d5c29d,#e8d8b7 48%,#cbb68f);transform:rotate(28deg);box-shadow:inset 0 0 0 2px rgba(120,100,69,.08)}
        .world-water{position:absolute;z-index:1;right:7%;bottom:15%;width:13%;height:7%;border-radius:50%;background:linear-gradient(135deg,#a6c8bd,#6f9e91);border:4px solid #e5dfc8;transform:rotate(-12deg);box-shadow:0 7px 12px #667d5833}
        .world-tree{position:absolute;z-index:2;color:#55764c;font-size:clamp(35px,5vw,58px);text-shadow:0 8px 0 #8b9d6d;filter:drop-shadow(0 9px 3px #40523a33)}
        .tree-a{left:9%;bottom:23%}.tree-b{right:11%;bottom:37%}.tree-c{left:46%;bottom:10%;font-size:35px}
        .world-fence{position:absolute;z-index:1;width:24%;height:9%;border:2px solid #9a8a66;border-bottom:0;transform:skewY(-25deg);opacity:.55}
        .fence-a{left:4%;bottom:13%}.fence-b{right:4%;top:44%}
        .world-building{position:absolute;z-index:4;width:clamp(112px,16%,174px);height:140px;border:0;background:transparent;cursor:pointer;transform-style:preserve-3d;transition:transform .25s ease,filter .25s ease}
        .world-building:hover,.world-building.is-selected{filter:drop-shadow(0 12px 12px rgba(38,60,39,.2));transform:translateY(-7px) scale(1.035)}
        .building-roof{position:absolute;top:7px;left:9%;width:82%;height:50px;background:linear-gradient(145deg,#a85f43,#7d4937);clip-path:polygon(50% 0,100% 42%,50% 100%,0 42%);border:1px solid #8c523c}
        .building-body{position:absolute;top:35px;left:17%;width:66%;height:66px;background:linear-gradient(90deg,#c9a77b 0 50%,#b99164 50%);clip-path:polygon(0 0,100% 0,100% 80%,50% 100%,0 80%);border-bottom:5px solid #8d6849;display:grid;place-items:center}
        .building-icon{margin-top:-9px;color:#fff4d8;font-size:27px;text-shadow:0 2px 3px #6b4b37}
        .building-label{position:absolute;top:103px;left:0;width:100%;display:block;text-align:center;color:#314632;text-shadow:0 1px 0 rgba(255,255,255,.75)}
        .building-label strong{display:block;font-size:11px;font-weight:900}.building-label small{display:block;margin-top:2px;font-size:8px;font-weight:700;opacity:.8}
        .world-building.is-selected .building-roof{background:linear-gradient(145deg,#d2ad62,#a8783f)}
        .world-building.is-selected .building-body{background:linear-gradient(90deg,#e1c18c,#c9a36e)}
        .farm{left:39%;top:22%}.stock{left:9%;top:47%}.orders{right:8%;top:46%}.customers{left:26%;top:64%}.growth{right:27%;top:14%}.finance{right:3%;top:15%}.agents{left:53%;top:60%}.compliance{left:2%;top:12%}
        .world-sign{position:absolute;z-index:3;left:50%;bottom:5%;transform:translateX(-50%);padding:8px 14px;border:1px solid #ffffff77;border-radius:99px;background:#fff9;color:#40543c;font-size:8px;font-weight:900;letter-spacing:.2em;white-space:nowrap}
        @media(max-width:640px){.lado-world{height:510px}.world-building{width:108px;height:120px}.building-label{top:94px}.building-label strong{font-size:9px}.building-label small{font-size:7px}.compliance{left:-2%;top:10%}.finance{right:-3%;top:13%}.growth{right:22%;top:4%}.farm{left:37%;top:25%}.stock{left:0;top:47%}.orders{right:0;top:46%}.customers{left:15%;top:68%}.agents{left:52%;top:66%}.tree-c{display:none}.world-water{right:5%;bottom:9%}}
        @media(prefers-reduced-motion:reduce){.world-building{transition:none}}
      `}</style>
    </main>
  );
}
