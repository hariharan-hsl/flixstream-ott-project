import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";
import FlixLogo from "../../shared/components/FlixLogo";
import PaymentModal from "./PaymentModal";
import dolbyAtmosLogo from "../../shared/assets/logos/dolby-atmos.svg";
import "./Pricing.css";

const PLANS = [
  {
    id: "basic",
    label: "Basic",
    price: { monthly: 149, annual: 99 },
    color: "#f5a623",
    colorBg: "rgba(245,166,35,0.08)",
    icon: "🎬",
    description: "Perfect for occasional viewers",
    features: [
      { text: "HD quality (720p)",         yes: true  },
      { text: "Full HD (1080p)",           yes: false },
      { text: "4K Ultra HD + HDR",         yes: false },
      { text: "Dolby Atmos audio",         yes: false },
      { text: "Ad-free experience",        yes: false },
      { text: "1 screen at a time",        yes: true  },
      { text: "10 GB downloads",           yes: true  },
      { text: "All devices",               yes: true  },
      { text: "Chromecast & AirPlay",      yes: false },
      { text: "Early access to content",   yes: false },
      { text: "Priority support",          yes: false },
      { text: "Cancel anytime",            yes: true  },
    ],
  },
  {
    id: "standard",
    label: "Standard",
    price: { monthly: 499, annual: 349 },
    color: "#1a6ef5",
    colorBg: "rgba(26,110,245,0.08)",
    icon: "📺",
    description: "Great for families & couples",
    features: [
      { text: "HD quality (720p)",         yes: true  },
      { text: "Full HD (1080p)",           yes: true  },
      { text: "4K Ultra HD + HDR",         yes: false },
      { text: "Dolby Atmos audio",         yes: false },
      { text: "Ad-free experience",        yes: true  },
      { text: "2 screens at a time",       yes: true  },
      { text: "25 GB downloads",           yes: true  },
      { text: "All devices",               yes: true  },
      { text: "Chromecast & AirPlay",      yes: true  },
      { text: "Early access to content",   yes: false },
      { text: "Priority support",          yes: false },
      { text: "Cancel anytime",            yes: true  },
    ],
  },
  {
    id: "premium",
    label: "Premium",
    price: { monthly: 699, annual: 499 },
    color: "#21d07a",
    colorBg: "rgba(33,208,122,0.08)",
    icon: "👑",
    description: "The ultimate streaming experience",
    popular: true,
    features: [
      { text: "HD quality (720p)",         yes: true },
      { text: "Full HD (1080p)",           yes: true },
      { text: "4K Ultra HD + HDR",         yes: true },
      { text: "Dolby Atmos audio",         yes: true },
      { text: "Ad-free experience",        yes: true },
      { text: "4 screens at a time",       yes: true },
      { text: "Unlimited downloads",       yes: true },
      { text: "All devices",               yes: true },
      { text: "Chromecast & AirPlay",      yes: true },
      { text: "Early access to content",   yes: true },
      { text: "Priority support",          yes: true },
      { text: "Cancel anytime",            yes: true },
    ],
  },
];

/* Dolby Atmos double-D mark (inline SVG, no external assets) */
const DolbyAtmosMark = ({ size = 14 }) => (
  <svg
    viewBox="0 0 48 32"
    width={Math.round(size * 1.5)}
    height={size}
    aria-hidden="true"
    focusable="false"
    style={{ verticalAlign: "-2px", marginRight: 6, flexShrink: 0 }}
  >
    <path d="M22.5 3.5 H16 C8.5 3.5 2.5 9 2.5 16 C2.5 23 8.5 28.5 16 28.5 H22.5 Z" fill="currentColor" />
    <path d="M25.5 3.5 H32 C39.5 3.5 45.5 9 45.5 16 C45.5 23 39.5 28.5 32 28.5 H25.5 Z" fill="currentColor" />
  </svg>
);

const isAtmos = (text) => /dolby atmos/i.test(text || "");

/* Full Dolby Atmos lockup — real official logo file
   (Wikimedia Commons) on a white plate */
const DolbyAtmosLockup = () => (
  <img src={dolbyAtmosLogo} alt="Dolby Atmos" />
);

const FAQ = [
  { q: "Can I change my plan at any time?",   a: "Yes! Upgrade or downgrade any time from your profile. Changes take effect immediately." },
  { q: "Is there a free trial?",              a: "New users get a 7-day free trial on any plan. No credit card required to start." },
  { q: "What devices can I watch on?",        a: "Smart TVs, smartphones, tablets, laptops and desktops — iOS, Android, Windows & macOS." },
  { q: "Can I cancel at any time?",           a: "Absolutely. No contracts or fees. Cancel anytime and continue until your billing period ends." },
  { q: "What's the difference between plans?", a: "Video quality (HD / Full HD / 4K), number of screens, and download limits. Premium gives you everything." },
];

const Pricing = () => {
  const [billing,   setBilling]   = useState("monthly");
  const [openFaq,   setOpenFaq]   = useState(null);
  const [payPlan,   setPayPlan]   = useState(null);
  const [payBill,   setPayBill]   = useState("monthly");
  const [payAmount, setPayAmount] = useState(null);
  const [payLabel,  setPayLabel]  = useState("");
  const [plans,     setPlans]     = useState(PLANS);
  const { user }                  = useAuth();
  const navigate                  = useNavigate();

  // Load live plan prices/features from the backend (admin-managed).
  // Falls back to the built-in defaults above; the amount actually
  // charged is always re-determined by the server at order creation.
  useEffect(() => {
    (async () => {
      try {
        const data = await api.getSubscriptions();
        const subs = (data.subscriptions || []).filter(s => ["basic", "standard", "premium"].includes(s.slug));
        if (subs.length === 3) {
          setPlans(subs.sort((a, b) => a.price - b.price).map(s => ({
            id: s.slug,
            label: s.name,
            price: { monthly: s.price, annual: s.annualPrice || s.price },
            color: s.color || "#e50914",
            colorBg: `${s.color || "#e50914"}14`,
            icon: s.icon || "🎬",
            description: s.description || "",
            popular: Boolean(s.isPopular),
            features: (s.features || []).map(f => ({ text: f.text, yes: Boolean(f.included) })),
          })));
        }
      } catch { /* keep defaults */ }
    })();
  }, []);

  const saving = (plan) =>
    Math.round(100 - (plan.price.annual * 100) / plan.price.monthly);

  const handleSelect = (planId, bill) => {
    if (!user) { navigate("/signup", { state: { from: "/pricing" } }); return; }
    const plan = plans.find(p => p.id === planId);
    setPayAmount(plan ? (bill === "annual" ? plan.price.annual : plan.price.monthly) : null);
    setPayLabel(plan ? plan.label : "");
    setPayPlan(planId);
    setPayBill(bill);
  };

  return (
    <div className="pricing-page">
      {payPlan && (
        <PaymentModal
          plan={payPlan}
          billing={payBill}
          amount={payAmount}
          planLabel={payLabel}
          onClose={() => setPayPlan(null)}
          onSuccess={() => { setPayPlan(null); navigate("/profile"); }}
        />
      )}

      <div className="pricing-bg">
        <div className="pricing-bg__glow pricing-bg__glow--1"/>
        <div className="pricing-bg__glow pricing-bg__glow--2"/>
        <div className="pricing-bg__grid"/>
      </div>

      {/* Top bar */}
      <div className="pricing-topbar">
        <FlixLogo size="md" linkTo="/"/>
        <Link to="/" className="pricing-topbar__back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 5l-7 7 7 7"/>
          </svg>
          Back to Home
        </Link>
      </div>

      <div className="pricing-inner">
        {/* Header */}
        <div className="pricing-header">
          <span className="pricing-header__eyebrow">💎 Simple Pricing</span>
          <h1 className="pricing-header__title">
            Choose Your <span>FlixStream</span> Plan
          </h1>
          <p className="pricing-header__sub">
            Stream thousands of movies & TV shows. Cancel anytime. No hidden fees.
          </p>

          {/* Billing Toggle */}
          <div className="pricing-toggle">
            <button
              className={`pricing-toggle__btn ${billing === "monthly" ? "active" : ""}`}
              onClick={() => setBilling("monthly")}>
              Monthly
            </button>
            <button
              className={`pricing-toggle__btn ${billing === "annual" ? "active" : ""}`}
              onClick={() => setBilling("annual")}>
              Annual
              <span className="pricing-toggle__save">Save up to 29%</span>
            </button>
          </div>
        </div>

        {/* Plan Cards */}
        <div className="pricing-cards">
          {plans.map(plan => (
            <div
              key={plan.id}
              className={`pricing-card ${plan.popular ? "pricing-card--popular" : ""} ${user?.plan === plan.id ? "pricing-card--current" : ""}`}
              style={{ "--plan-color": plan.color, "--plan-bg": plan.colorBg }}
            >
              {plan.popular && (
                <div className="pricing-card__popular-badge">⭐ Most Popular</div>
              )}
              {user?.plan === plan.id && (
                <div className="pricing-card__current-badge">✓ Current Plan</div>
              )}

              <div className="pricing-card__head">
                <div className="pricing-card__icon">{plan.icon}</div>
                <h2 className="pricing-card__name" style={{ color: plan.color }}>{plan.label}</h2>
                <p className="pricing-card__desc">{plan.description}</p>

                {plan.id === "premium" && (
                  <div className="pricing-card__atmos-logo">
                    <DolbyAtmosLockup />
                  </div>
                )}

                <div className="pricing-card__price-row">
                  <span className="pricing-card__currency">₹</span>
                  <span className="pricing-card__amount">
                    {billing === "monthly" ? plan.price.monthly : plan.price.annual}
                  </span>
                  <span className="pricing-card__period">/mo</span>
                </div>

                {billing === "annual" && (
                  <div className="pricing-card__save-tag" style={{ color: plan.color }}>
                    Save {saving(plan)}% vs monthly
                  </div>
                )}
              </div>

              <ul className="pricing-card__features">
                {plan.features.map((f, i) => (
                  <li key={i} className={f.yes ? "" : "pricing-card__feature--no"}>
                    {f.yes ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    )}
                    {isAtmos(f.text) && <DolbyAtmosMark size={13} />}
                    {f.text}
                  </li>
                ))}
              </ul>

              <button
                className={`pricing-card__cta ${user?.plan === plan.id ? "pricing-card__cta--current" : ""}`}
                onClick={() => user?.plan !== plan.id && handleSelect(plan.id, billing)}
                style={user?.plan !== plan.id ? { "--btn-color": plan.color } : {}}
              >
                {user?.plan === plan.id
                  ? "✓ Your Current Plan"
                  : user
                  ? `Switch to ${plan.label} →`
                  : `Start ${plan.label} Free Trial →`}
              </button>
            </div>
          ))}
        </div>

        {/* Feature comparison table */}
        <div className="pricing-table-wrap">
          <h2 className="pricing-table-title">Full Feature Comparison</h2>
          <div className="pricing-table">
            <div className="pricing-table__head">
              <div className="pricing-table__col pricing-table__col--feature">Features</div>
              {plans.map(p => (
                <div key={p.id} className="pricing-table__col" style={{ color: p.color }}>
                  {p.label}
                </div>
              ))}
            </div>
            {[
              ["Video Quality",   "HD",    "Full HD", "4K + HDR"],
              ["Screens",         "1",     "2",       "4"],
              ["Downloads",       "10 GB", "25 GB",   "Unlimited"],
              ["Ads",             "Yes",   "No",      "No"],
              ["Chromecast & AirPlay", "✕", "✓",      "✓"],
              ["Dolby Atmos",     "✕",     "✕",       "✓"],
              ["Early Access",    "✕",     "✕",       "✓"],
              ["Priority Support","✕",     "✕",       "✓"],
            ].map(([feature, ...vals], i) => (
              <div key={i} className="pricing-table__row">
                <div className="pricing-table__col pricing-table__col--feature">
                  {isAtmos(feature) && <DolbyAtmosMark size={13} />}
                  {feature}
                </div>
                {vals.map((v, j) => (
                  <div key={j} className="pricing-table__col"
                    style={{ color: v === "✕" ? "var(--text-muted)" : v === "✓" ? "#21d07a" : "#fff" }}>
                    {v}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Trust badges */}
        <div className="pricing-trust">
          {[
            { icon:"🔒", label:"Secure Payments" },
            { icon:"🔄", label:"Cancel Anytime"  },
            { icon:"🎁", label:"7-Day Free Trial" },
            { icon:"📱", label:"All Devices"      },
            { icon:"🌐", label:"No Hidden Fees"   },
          ].map(t => (
            <div key={t.label} className="pricing-trust__item">
              <span className="pricing-trust__icon">{t.icon}</span>
              <span className="pricing-trust__label">{t.label}</span>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className="pricing-faq">
          <h2 className="pricing-faq__title">Frequently Asked Questions</h2>
          <div className="pricing-faq__list">
            {FAQ.map((item, i) => (
              <div
                key={i}
                className={`pricing-faq__item ${openFaq === i ? "open" : ""}`}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                <div className="pricing-faq__question">
                  <span>{item.q}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </div>
                {openFaq === i && (
                  <div className="pricing-faq__answer">{item.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Pricing;
