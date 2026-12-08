import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart, Area, ComposedChart, Bar, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import api from "../../shared/services/api";
import "./Admin.css";

/* All dashboard values come from MongoDB via /api/stats (no demo data). */
const EMPTY_STATS = {
  totalUsers: 0, totalMovies: 0, totalRevenue: 0,
  premiumUsers: 0, standardUsers: 0, basicUsers: 0,
  activeSubscriptions: 0,
};

const PLAN_COLORS = { premium: "#21d07a", standard: "#1a6ef5", basic: "#f5a623" };
const PIE_COLORS  = ["#21d07a", "#1a6ef5", "#f5a623"];

/* ── Chart range toggle (6M / 12M) ── */
const RangeToggle = ({ range, setRange }) => (
  <div className="adm-range-toggle">
    {[6, 12].map((n) => (
      <button key={n} className={range === n ? "active" : ""} onClick={() => setRange(n)}>
        {n}M
      </button>
    ))}
  </div>
);

/* Compact ₹ axis ticks: ₹500 → ₹1.5k → ₹2L */
const fmtAxisMoney = (v) =>
  v >= 100000 ? `₹${(v / 100000).toFixed(1)}L`
  : v >= 1000 ? `₹${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`
  : `₹${v}`;

/* ── Stat Card ── */
const StatCard = ({ icon, label, value, sub, color, trend }) => (
  <div className="adm-stat-card" style={{ "--stat-color": color }}>
    <div className="adm-stat-card__top">
      <div className="adm-stat-card__icon">{icon}</div>
      {trend && (
        <span className={`adm-stat-card__trend ${String(trend).includes("↓") ? "adm-stat-card__trend--down" : ""}`}>
          {trend}
        </span>
      )}
    </div>
    <div className="adm-stat-card__value">{value}</div>
    <div className="adm-stat-card__label">{label}</div>
    {sub && <div className="adm-stat-card__sub">{sub}</div>}
  </div>
);

const AdminDashboard = () => {
  const [stats,    setStats]    = useState(EMPTY_STATS);
  const [monthly,  setMonthly]  = useState([]);
  const [users,    setUsers]    = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [range,    setRange]    = useState(6); // chart window: 6 or 12 months
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getStats();
        if (data.ok) {
          setStats(data.stats);
          if (data.monthlyData?.length)  setMonthly(data.monthlyData);
          if (data.recentUsers?.length)  setUsers(data.recentUsers);
          if (data.recentPayments?.length) setPayments(data.recentPayments);
        }
      } catch (err) {
        toast(err.message || "Could not load dashboard data from the server.", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const fmtMoney = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
  const fmtDate  = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  /* Real month-over-month revenue change from MongoDB monthlyData
     (no fabricated growth numbers — hidden when there's no baseline). */
  const revenueTrend = (() => {
    if (monthly.length < 2) return null;
    const cur  = monthly[monthly.length - 1].revenue  || 0;
    const prev = monthly[monthly.length - 2].revenue || 0;
    if (prev <= 0) return null;
    const pct = Math.round(((cur - prev) / prev) * 100);
    if (pct === 0) return null;
    return `${pct > 0 ? "↑" : "↓"} ${Math.abs(pct)}%`;
  })();

  /* New paid subscribers this month (real, from monthlyData) */
  const newThisMonth = monthly.length ? (monthly[monthly.length - 1].subscribers || 0) : 0;

  /* Chart window + period totals (all derived from the same monthlyData) */
  const chartData = monthly.slice(-range);
  const periodRevenue      = chartData.reduce((s, d) => s + (d.revenue || 0), 0);
  const periodNewSubs      = chartData.reduce((s, d) => s + (d.newSubscribers ?? d.subscribers ?? 0), 0);
  const periodTransactions = chartData.reduce((s, d) => s + (d.transactions || 0), 0);
  const periodAvgTicket    = periodTransactions ? Math.round(periodRevenue / periodTransactions) : 0;
  const hasChartData       = chartData.some((d) => (d.revenue || 0) > 0 || (d.newSubscribers ?? d.subscribers ?? 0) > 0);

  const piePlanData = [
    { name: "Premium",  value: stats.premiumUsers  || 0 },
    { name: "Standard", value: stats.standardUsers || 0 },
    { name: "Basic",    value: stats.basicUsers    || 0 },
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0]?.payload || {};
    return (
      <div style={{ background: "#1e1e2a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "10px 14px", minWidth: 150 }}>
        <p style={{ color: "#fff", fontWeight: 700, marginBottom: 4 }}>{row.label || label}</p>
        {payload.map((p, i) => (
          <p key={p.dataKey || i} style={{ color: p.color || p.stroke || "#fff", fontSize: 12, fontWeight: 600 }}>
            {p.name}: {p.dataKey === "revenue" ? fmtMoney(p.value) : p.value}
          </p>
        ))}
        {row.transactions != null && (
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, marginTop: 4 }}>
            Transactions: {row.transactions}
          </p>
        )}
      </div>
    );
  };

  return (
    <AdminLayout>
      <ToastContainer />

      {/* Page Header */}
      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>📊 Dashboard Overview</h1>
          <p>Welcome back! Here's what's happening on FlixStream today.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link to="/admin/movies/add" className="adm-btn adm-btn--primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
            Add Movie
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="adm-stats-grid">
        <StatCard icon="🎬" label="Total Movies"         value={loading ? "—" : stats.totalMovies}        color="#e50914" />
        <StatCard icon="👥" label="Registered Users"     value={loading ? "—" : stats.totalUsers}         color="#1a6ef5" />
        <StatCard icon="💎" label="Active Subscriptions" value={loading ? "—" : stats.activeSubscriptions} color="#21d07a" sub={loading ? "" : `+${newThisMonth} paid this month`} />
        <StatCard icon="👑" label="Premium Users"        value={loading ? "—" : stats.premiumUsers}       color="#f5a623"  sub={`Standard: ${stats.standardUsers || 0}`} />
        <StatCard icon="💰" label="Total Revenue"        value={loading ? "—" : fmtMoney(stats.totalRevenue)} color="#9333ea" trend={loading ? null : revenueTrend} />
        <StatCard icon="📺" label="Basic Users"          value={loading ? "—" : stats.basicUsers}         color="#06b6d4"  sub="Entry plan" />
      </div>

      {/* Charts Row */}
      <div className="adm-grid-chart">
        {/* Revenue Area Chart — dual axis: ₹ (left) vs subscribers (right) */}
        <div className="adm-card" style={{ marginBottom: 0 }}>
          <div className="adm-card__header">
            <div className="adm-card__title">
              <div className="adm-card__title-accent"/>
              Monthly Revenue & Subscribers
            </div>
            <RangeToggle range={range} setRange={setRange} />
          </div>
          <div className="adm-chart-meta">
            <span>Revenue <strong className="adm-chart-meta__rev">{fmtMoney(periodRevenue)}</strong></span>
            <span>New subscribers <strong className="adm-chart-meta__sub">{periodNewSubs}</strong></span>
            <span>Transactions <strong>{periodTransactions}</strong></span>
            <span>Avg. payment <strong>{fmtMoney(periodAvgTicket)}</strong></span>
          </div>
          {loading || hasChartData ? (
            <ResponsiveContainer width="100%" height={260} className="adm-chart">
              <AreaChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#e50914" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#e50914" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="subGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#1a6ef5" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#1a6ef5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                <XAxis dataKey="label" stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={24}/>
                <YAxis yAxisId="revenue" orientation="left" width={46} tickFormatter={fmtAxisMoney} stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false}/>
                <YAxis yAxisId="subs" orientation="right" width={30} allowDecimals={false} stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false}/>
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "4 4" }}/>
                <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}/>
                <Area yAxisId="revenue" type="monotone" dataKey="revenue" name="Revenue (₹)" stroke="#e50914" fill="url(#revGrad)" strokeWidth={2.5} dot={{ r: 3.5, fill: "#e50914", strokeWidth: 0 }} activeDot={{ r: 5 }}/>
                <Area yAxisId="subs" type="monotone" dataKey="newSubscribers" name="New Subscribers" stroke="#1a6ef5" fill="url(#subGrad)" strokeWidth={2.5} dot={{ r: 3.5, fill: "#1a6ef5", strokeWidth: 0 }} activeDot={{ r: 5 }}/>
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="adm-chart-empty" style={{ minHeight: 260 }}>
              <span>📭</span>
              <p>No successful payments in the last {range} months yet. Revenue and new subscribers will appear here once payments come in.</p>
            </div>
          )}
        </div>

        {/* Plan Distribution Pie */}
        <div className="adm-card" style={{ marginBottom: 0 }}>
          <div className="adm-card__header">
            <div className="adm-card__title">
              <div className="adm-card__title-accent"/>
              Plan Distribution
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200} className="adm-chart">
            <PieChart>
              <Pie data={piePlanData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                paddingAngle={4} dataKey="value" stroke="none">
                {piePlanData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]}/>)}
              </Pie>
              <Tooltip formatter={(v) => [`${v} users`]} contentStyle={{ background: "#1e1e2a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}/>
              <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}/>
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
            {piePlanData.map((p, i) => (
              <div key={p.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: PIE_COLORS[i] }}/>
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>{p.name}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: PIE_COLORS[i] }}>{p.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Subscription Growth — bars: new subscribers, line: cumulative */}
      <div className="adm-card">
        <div className="adm-card__header">
          <div className="adm-card__title">
            <div className="adm-card__title-accent"/>
            Monthly Subscription Growth
          </div>
          <RangeToggle range={range} setRange={setRange} />
        </div>
        {loading || hasChartData ? (
          <ResponsiveContainer width="100%" height={220} className="adm-chart">
            <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#ff2b36"/>
                  <stop offset="95%" stopColor="#8f060f"/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false}/>
              <XAxis dataKey="label" stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={24}/>
              <YAxis yAxisId="new" orientation="left" width={34} allowDecimals={false} stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false}/>
              <YAxis yAxisId="cum" orientation="right" width={30} allowDecimals={false} stroke="rgba(255,255,255,0.3)" fontSize={11} tickLine={false}/>
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }}/>
              <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}/>
              <Bar yAxisId="new" dataKey="newSubscribers" name="New Subscribers" fill="url(#barGrad)" radius={[6,6,0,0]} maxBarSize={44} animationDuration={1000} animationEasing="ease-in-out"/>
              <Line yAxisId="cum" type="monotone" dataKey="cumulativeSubscribers" name="Cumulative Subscribers" stroke="#21d07a" strokeWidth={2.5} dot={{ r: 3.5, fill: "#21d07a", strokeWidth: 0 }} activeDot={{ r: 5 }} animationDuration={1400} animationEasing="ease-in-out"/>
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="adm-chart-empty" style={{ minHeight: 220 }}>
            <span>📈</span>
            <p>No new subscribers in the last {range} months yet. Growth bars and the cumulative line will appear after the first successful payments.</p>
          </div>
        )}
      </div>

      {/* Bottom Tables */}
      <div className="adm-grid-2">
        {/* Recent Users */}
        <div className="adm-card" style={{ marginBottom: 0 }}>
          <div className="adm-card__header">
            <div className="adm-card__title">
              <div className="adm-card__title-accent"/>
              Recent Registrations
            </div>
            <Link to="/admin/users" className="adm-btn adm-btn--secondary adm-btn--sm">View All</Link>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Name</th><th>Plan</th><th>Joined</th></tr></thead>
              <tbody>
                {users.slice(0,5).map((u, i) => (
                  <tr key={u._id || i}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 28, height: 28, borderRadius: 7, background: "linear-gradient(135deg,#e50914,#990000)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff", flexShrink: 0 }}>
                          {u.name?.charAt(0)}
                        </div>
                        <div>
                          <strong>{u.name}</strong>
                          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={`adm-badge adm-badge--${u.plan}`}>{u.plan}</span></td>
                    <td>{fmtDate(u.joinedAt || u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="adm-card" style={{ marginBottom: 0 }}>
          <div className="adm-card__header">
            <div className="adm-card__title">
              <div className="adm-card__title-accent"/>
              Recent Payments
            </div>
            <Link to="/admin/payments" className="adm-btn adm-btn--secondary adm-btn--sm">View All</Link>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>User</th><th>Amount</th><th>Method</th><th>Status</th></tr></thead>
              <tbody>
                {payments.slice(0,5).map((p, i) => (
                  <tr key={p._id || i}>
                    <td><strong>{p.userName}</strong></td>
                    <td style={{ color: "#21d07a", fontWeight: 700 }}>{fmtMoney(p.amount)}</td>
                    <td>{p.method}</td>
                    <td><span className={`adm-badge adm-badge--${p.status}`}>{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;
