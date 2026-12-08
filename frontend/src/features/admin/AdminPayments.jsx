import { useState, useEffect } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import api from "../../shared/services/api";

const METHOD_ICONS = { GPay:"🟣", PhonePe:"💙", Paytm:"🔵", UPI:"📲", Card:"💳", "Debit Card":"💳", "Credit Card":"💳", NetBanking:"🏦", upi:"📲", card:"💳", netbanking:"🏦", wallet:"👛", paytm:"🔵", razorpay:"💳" };
const PLAN_COLOR   = { premium:"#21d07a", standard:"#1a6ef5", basic:"#f5a623" };

const AdminPayments = () => {
  const [payments, setPayments] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [planF,    setPlanF]    = useState("");
  const [statusF,  setStatusF]  = useState("");
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getPayments();
        setPayments(r.payments || []);
      } catch (err) {
        toast(err.message || "Could not load payments from the server.", "error");
      }
    })().finally(() => setLoading(false));
  }, []);

  const filtered = payments.filter(p => {
    const q = search.toLowerCase();
    if (search && !p.userName?.toLowerCase().includes(q) && !p.userEmail?.toLowerCase().includes(q) && !p.transactionId?.toLowerCase().includes(q)) return false;
    if (planF   && p.plan   !== planF)   return false;
    if (statusF && p.status !== statusF) return false;
    return true;
  });

  const totalRevenue   = payments.filter(p => p.status === "success").reduce((s, p) => s + p.amount, 0);
  const successCount   = payments.filter(p => p.status === "success").length;
  const failedCount    = payments.filter(p => p.status === "failed").length;
  const premiumRevenue = payments.filter(p => p.status === "success" && p.plan === "premium").reduce((s, p) => s + p.amount, 0);

  const fmtDate = (d) => new Date(d).toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" });
  const fmtMoney = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

  return (
    <AdminLayout>
      <ToastContainer />
      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>💳 Payment Management</h1>
          <p>{filtered.length} transactions · <span style={{ color:"#21d07a", fontWeight:700 }}>Razorpay · verified server-side</span></p>
        </div>
      </div>

      {/* Stats */}
      <div className="adm-stats-grid">
        <div className="adm-stat-card" style={{ "--stat-color":"#21d07a" }}>
          <div className="adm-stat-card__top"><div className="adm-stat-card__icon">💰</div></div>
          <div className="adm-stat-card__value">{fmtMoney(totalRevenue)}</div>
          <div className="adm-stat-card__label">Total Revenue</div>
        </div>
        <div className="adm-stat-card" style={{ "--stat-color":"#1a6ef5" }}>
          <div className="adm-stat-card__top"><div className="adm-stat-card__icon">✅</div></div>
          <div className="adm-stat-card__value">{successCount}</div>
          <div className="adm-stat-card__label">Successful</div>
        </div>
        <div className="adm-stat-card" style={{ "--stat-color":"#e50914" }}>
          <div className="adm-stat-card__top"><div className="adm-stat-card__icon">❌</div></div>
          <div className="adm-stat-card__value">{failedCount}</div>
          <div className="adm-stat-card__label">Failed</div>
        </div>
        <div className="adm-stat-card" style={{ "--stat-color":"#f5a623" }}>
          <div className="adm-stat-card__top"><div className="adm-stat-card__icon">👑</div></div>
          <div className="adm-stat-card__value">{fmtMoney(premiumRevenue)}</div>
          <div className="adm-stat-card__label">Premium Revenue</div>
        </div>
      </div>

      {/* Filters */}
      <div className="adm-filter-row">
        <div className="adm-search" style={{ flex:1, maxWidth:400 }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input placeholder="Search by name, email or transaction ID..." value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch("")} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.4)", cursor:"pointer" }}>✕</button>}
        </div>
        <select className="adm-select" value={planF} onChange={e => setPlanF(e.target.value)}>
          <option value="">All Plans</option>
          <option value="premium">Premium</option>
          <option value="standard">Standard</option>
          <option value="basic">Basic</option>
        </select>
        <select className="adm-select" value={statusF} onChange={e => setStatusF(e.target.value)}>
          <option value="">All Status</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {/* Table */}
      <div className="adm-card">
        <div className="adm-table-wrap adm-payments-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>User</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Cycle</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}>
                    {Array(8).fill(0).map((_, j) => (
                      <td key={j}><div className="adm-skeleton" style={{ height:14, borderRadius:4 }} /></td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign:"center", padding:40, color:"rgba(255,255,255,0.3)" }}>No payments found</td></tr>
              ) : filtered.map(p => (
                <tr key={p._id}>
                  <td>
                    <span style={{ fontFamily:"monospace", fontSize:11, color:"rgba(255,255,255,0.5)", background:"rgba(255,255,255,0.05)", padding:"3px 8px", borderRadius:5 }}>
                      {p.transactionId}
                    </span>
                  </td>
                  <td>
                    <strong>{p.userName}</strong>
                    <div style={{ fontSize:11, color:"rgba(255,255,255,0.3)" }}>{p.userEmail}</div>
                  </td>
                  <td>
                    <span className={`adm-badge adm-badge--${p.plan}`}>{p.plan}</span>
                  </td>
                  <td style={{ color: PLAN_COLOR[p.plan] || "#21d07a", fontWeight:800 }}>
                    {fmtMoney(p.amount)}
                  </td>
                  <td>
                    <span style={{ display:"flex", alignItems:"center", gap:5 }}>
                      <span>{METHOD_ICONS[p.method] || "💳"}</span>
                      <span style={{ fontSize:12 }}>{p.method}</span>
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize:11, color:"rgba(255,255,255,0.4)", textTransform:"capitalize" }}>{p.billingCycle}</span>
                  </td>
                  <td>
                    <span className={`adm-badge adm-badge--${p.status}`}>{p.status}</span>
                  </td>
                  <td style={{ fontSize:11, color:"rgba(255,255,255,0.4)" }}>
                    {fmtDate(p.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        <div className="adm-payment-cards" aria-label="Payment transactions">
          {loading ? (
            Array(3).fill(0).map((_, i) => <div className="adm-payment-card adm-payment-card--loading" key={i} />)
          ) : filtered.length === 0 ? (
            <div className="adm-payment-cards__empty">No payments found</div>
          ) : filtered.map(p => (
            <article className="adm-payment-card" key={p._id}>
              <div className="adm-payment-card__head">
                <div className="adm-payment-card__user">
                  <strong>{p.userName}</strong>
                  <span>{p.userEmail}</span>
                </div>
                <span className={`adm-badge adm-badge--${p.plan}`}>{p.plan}</span>
              </div>
              <div className="adm-payment-card__amount-row">
                <strong style={{ color: PLAN_COLOR[p.plan] || "#21d07a" }}>{fmtMoney(p.amount)}</strong>
                <span className={`adm-badge adm-badge--${p.status}`}>{p.status}</span>
              </div>
              <div className="adm-payment-card__transaction">
                <span>Transaction ID</span>
                <code>{p.transactionId}</code>
              </div>
              <div className="adm-payment-card__details">
                <div>
                  <span>Method</span>
                  <strong>{METHOD_ICONS[p.method] || "💳"} {p.method}</strong>
                </div>
                <div>
                  <span>Billing cycle</span>
                  <strong>{p.billingCycle}</strong>
                </div>
                <div className="adm-payment-card__date">
                  <span>Date</span>
                  <strong>{fmtDate(p.createdAt)}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      {/* Demo notice */}

      <div style={{ background:"rgba(245,166,35,0.08)", border:"1px solid rgba(245,166,35,0.3)", borderRadius:12, padding:"14px 18px", marginTop:16, display:"flex", alignItems:"center", gap:12 }}>
        <span style={{ fontSize:20 }}>⚠️</span>
        <div>
          <div style={{ fontSize:13, fontWeight:700, color:"#f5a623" }}>RAZORPAY TRANSACTIONS</div>
          <div style={{ fontSize:12, color:"rgba(255,255,255,0.5)" }}>Orders are created on the server and subscriptions activate only after Razorpay signature verification. In Test Mode no real money moves.</div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminPayments;
