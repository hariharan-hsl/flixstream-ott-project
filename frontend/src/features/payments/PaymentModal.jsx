import { useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";
import gpayLogo from "../../shared/assets/logos/gpay.svg";
import phonepeLogo from "../../shared/assets/logos/phonepe.svg";
import paytmLogo from "../../shared/assets/logos/paytm.svg";
import upiLogo from "../../shared/assets/logos/upi.svg";
import visaLogo from "../../shared/assets/logos/visa.svg";
import rupayLogo from "../../shared/assets/logos/rupay.png";
import mastercardLogo from "../../shared/assets/logos/mastercard.svg";
import "./PaymentModal.css";

/* ═══════════════════════════════════════════════════════
   Payment Method Logos — real official brand logo files
   (downloaded from Wikimedia Commons into
   src/shared/assets/logos; Net Banking has no official
   logo, so it keeps a drawn bank icon)
   (Razorpay Checkout itself handles the actual payment
   methods: UPI, GPay, PhonePe, cards, net banking, wallets)
   ═══════════════════════════════════════════════════════ */

const GPay = () => <img src={gpayLogo} alt="Google Pay" />;

const PhonePe = () => <img src={phonepeLogo} alt="PhonePe" />;

const Paytm = () => <img src={paytmLogo} alt="Paytm" />;

const UPILogo = () => <img src={upiLogo} alt="UPI" />;

const VisaLogo = () => <img src={visaLogo} alt="Visa" />;

const MastercardLogo = () => <img src={mastercardLogo} alt="Mastercard" />;

const RuPayLogo = () => <img src={rupayLogo} alt="RuPay" />;

const NetBankingLogo = () => (
  <svg viewBox="0 0 110 40" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Net Banking">
    {/* Bank building */}
    <g fill="#1a6ef5">
      <polygon points="52,5 76,14 28,14"/>
      <rect x="28" y="16.5" width="48" height="3" rx="1"/>
      <rect x="33" y="21.5" width="5" height="9"/>
      <rect x="43.5" y="21.5" width="5" height="9"/>
      <rect x="54" y="21.5" width="5" height="9"/>
      <rect x="64.5" y="21.5" width="5" height="9"/>
      <rect x="26" y="32.5" width="52" height="3" rx="1"/>
    </g>
    {/* Verified check badge */}
    <circle cx="76" cy="29" r="9.5" fill="#21d07a" stroke="#0e0e16" strokeWidth="2"/>
    <path d="M71.8 29.2 l3 3 l5.4-5.8" fill="none" stroke="#05301d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const RazorpayLogo = () => (
  <svg viewBox="0 0 90 28" xmlns="http://www.w3.org/2000/svg">
    <text x="2" y="21" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="17" fill="#0f52ba">Razorpay</text>
  </svg>
);

/* Payment method config — displayed for reference; Razorpay Checkout
   offers all of these methods securely. We never collect card/UPI data. */
const METHODS = [
  { id:"gpay",       label:"Google Pay",   Logo: GPay,          color:"#4285f4",  bg:"#ffffff" },
  { id:"phonepe",    label:"PhonePe",      Logo: PhonePe,       color:"#5f259f",  bg:"#ffffff" },
  { id:"paytm",      label:"Paytm",        Logo: Paytm,         color:"#00b9f1",  bg:"#ffffff" },
  { id:"upi",        label:"UPI ID",       Logo: UPILogo,       color:"#f58220",  bg:"#ffffff" },
  { id:"credit",     label:"Credit Card",  Logo: VisaLogo,      color:"#1a1f71",  bg:"#ffffff" },
  { id:"rupay",      label:"RuPay",        Logo: RuPayLogo,     color:"#2c3e9e",  bg:"#ffffff" },
  { id:"debit",      label:"Debit Card",   Logo: MastercardLogo,color:"#eb001b",  bg:"#ffffff" },
  { id:"netbanking", label:"Net Banking",  Logo: NetBankingLogo,color:"#1a6ef5",  bg:"#ffffff" },
];

const PLAN_INFO = {
  basic:    { label:"Basic",    color:"#f5a623", monthly:149, annual:99  },
  standard: { label:"Standard", color:"#1a6ef5", monthly:499, annual:349 },
  premium:  { label:"Premium",  color:"#21d07a", monthly:699, annual:499 },
};

/* Display name for the method Razorpay actually reported server-side */
const METHOD_NAMES = {
  upi: "UPI", card: "Card", netbanking: "Net Banking", wallet: "Wallet",
  emi: "EMI", paylater: "Pay Later", paypal: "PayPal",
};

const PaymentModal = ({ plan, billing = "monthly", onClose, onSuccess, amount: amountProp, planLabel }) => {
  const { user, updatePlan } = useAuth();
  const [method,  setMethod]  = useState("gpay");
  const [step,    setStep]    = useState("select"); // select | form | processing | success
  const [txId,    setTxId]    = useState("");
  const [paidMethod, setPaidMethod] = useState(""); // method Razorpay actually used
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  if (!plan) return null;

  const info   = PLAN_INFO[plan] || PLAN_INFO.basic;
  const label  = planLabel || info.label;
  const amount = amountProp ?? (billing === "annual" ? info.annual : info.monthly);
  const disc   = billing === "annual"
    ? Math.round(((info.monthly - info.annual) / info.monthly) * 100)
    : 0;

  const failWith = (msg) => {
    setErrorMsg(msg);
    setStep("form");
    setLoading(false);
    toast.error(msg);
  };

  /* ── Razorpay: create server order → Checkout.js → server verification ── */
  const handlePay = async () => {
    if (!user) { failWith("Please sign in before subscribing."); return; }
    setErrorMsg("");
    setLoading(true);
    setStep("processing");

    let orderData;
    try {
      orderData = await api.createRazorpayOrder({ plan, billingCycle: billing });
    } catch (err) {
      failWith(err.message || "Could not start payment. Please try again.");
      return;
    }

    if (!window.Razorpay) {
      failWith("Razorpay Checkout could not be loaded. Check your connection and retry.");
      return;
    }

    const rzp = new window.Razorpay({
      key: orderData.keyId,
      amount: orderData.order.amount,
      currency: orderData.order.currency,
      order_id: orderData.order.id,
      name: "FlixStream",
      description: `${label} Plan · ${billing === "annual" ? "Annual" : "Monthly"}`,
      theme: { color: info.color },
      prefill: {
        name: user.name || "",
        email: user.email || "",
        contact: user.phone || "",
      },
      notes: { plan, billingCycle: billing },
      modal: {
        ondismiss: async () => {
          try {
            await api.reportPaymentFailure({ razorpay_order_id: orderData.order.id, reason: "dismissed" });
          } catch { /* best-effort record */ }
          failWith("Payment cancelled. No charge was completed — you can try again.");
        },
      },
      handler: async (response) => {
        setStep("processing");
        try {
          const verified = await api.verifyRazorpayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          setTxId(response.razorpay_payment_id);
          if (verified.payment?.method) setPaidMethod(verified.payment.method);
          if (verified.user) updatePlan(verified.user);
          else updatePlan(plan);
          toast.success("Payment successful — subscription activated!");
          setLoading(false);
          setStep("success");
        } catch (err) {
          failWith(err.message || "Payment verification failed. If money was deducted, Razorpay will refund it automatically.");
        }
      },
    });

    rzp.on("payment.failed", async (resp) => {
      const orderId = resp?.error?.metadata?.order_id || orderData.order.id;
      try {
        await api.reportPaymentFailure({ razorpay_order_id: orderId, reason: resp?.error?.description || "failed" });
      } catch { /* best-effort record */ }
      failWith(resp?.error?.description ? `Payment failed: ${resp.error.description}` : "Payment failed. Please try another method.");
    });

    try {
      rzp.open();
    } catch {
      failWith("Could not open Razorpay Checkout. Please try again.");
    }
  };

  const selectedMethod = METHODS.find(m => m.id === method);

  const finishSuccess = () => {
    onClose();
    if (onSuccess) onSuccess({ plan, amount, txId, method });
  };

  return (
    <div className="pay-backdrop" onClick={onClose}>
      <div className="pay-modal" onClick={e => e.stopPropagation()}>

        {/* Secure-payment banner */}
        <div className="pay-demo-banner">
          🔒 Secure payment powered by Razorpay · UPI · GPay · PhonePe · Cards · Net Banking
        </div>

        {/* ── Success ── */}
        {step === "success" && (
          <div className="pay-success">
            <div className="pay-success__anim">
              <svg viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="36" fill="none" stroke="#21d07a" strokeWidth="4" className="pay-success__ring"/>
                <polyline points="24,40 36,52 56,30" fill="none" stroke="#21d07a" strokeWidth="4"
                  strokeLinecap="round" strokeLinejoin="round" className="pay-success__check"/>
              </svg>
            </div>
            <h2 className="pay-success__title">Payment Successful! 🎉</h2>
            <p className="pay-success__subtitle">
              Welcome to <strong>FlixStream {label}</strong>
            </p>
            <div className="pay-success__details">
              {[
                ["Plan",           <span style={{color:info.color,fontWeight:800}}>{label}</span>],
                ["Amount Paid",    <span style={{color:"#21d07a",fontWeight:800}}>₹{amount}</span>],
                ["Billing",        billing === "annual" ? "Annual" : "Monthly"],
                ["Method",         paidMethod ? (METHOD_NAMES[paidMethod] || paidMethod) : selectedMethod?.label],
                ["Transaction ID", <span style={{fontFamily:"monospace",fontSize:11,color:"rgba(255,255,255,0.5)"}}>{txId}</span>],
              ].map(([k,v],i) => (
                <div key={i} className="pay-success__row">
                  <span>{k}</span><span>{v}</span>
                </div>
              ))}
            </div>
            <button className="pay-cta" onClick={finishSuccess} style={{ background: info.color }}>
              Start Watching →
            </button>
            <p style={{fontSize:11,color:"rgba(255,255,255,0.3)",marginTop:12,textAlign:"center"}}>
              Subscription activated after server-side payment verification.
            </p>
          </div>
        )}

        {/* ── Processing ── */}
        {step === "processing" && (
          <div className="pay-processing">
            <div className="pay-processing__spinner">
              <svg viewBox="0 0 50 50">
                <circle cx="25" cy="25" r="20" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4"/>
                <circle cx="25" cy="25" r="20" fill="none" stroke={info.color} strokeWidth="4"
                  strokeDasharray="80 45" strokeLinecap="round" className="pay-spin"/>
              </svg>
            </div>
            <div className="pay-processing__method-logo">
              <RazorpayLogo />
            </div>
            <p className="pay-processing__label">Opening secure checkout…</p>
            <p className="pay-processing__sub">Please wait, do not close this window</p>
          </div>
        )}

        {/* ── Main UI ── */}
        {(step === "select" || step === "form") && (
          <>
            {/* Header */}
            <div className="pay-header">
              <div>
                <h2 className="pay-title">Complete Payment</h2>
                <p className="pay-subtitle">Secure checkout · FlixStream {label}</p>
              </div>
              <button className="pay-close" onClick={onClose} aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>

            {/* Plan Summary */}
            <div className="pay-plan-summary" style={{"--plan-color":info.color}}>
              <div className="pay-plan-summary__icon">
                {plan==="premium"?"👑":plan==="standard"?"📺":"🎬"}
              </div>
              <div className="pay-plan-summary__info">
                <span className="pay-plan-summary__name" style={{color:info.color}}>
                  {label} Plan
                </span>
                <span className="pay-plan-summary__billing">
                  {billing==="annual"?"Annual billing":"Monthly billing"}
                </span>
              </div>
              <div className="pay-plan-summary__price">
                <div className="pay-plan-summary__amount">
                  ₹{amount}<span>/mo</span>
                </div>
                {disc > 0 && (
                  <div className="pay-plan-summary__discount">Save {disc}%</div>
                )}
              </div>
            </div>

            {/* Price breakdown */}
            <div className="pay-breakdown">
              <div className="pay-breakdown__row">
                <span>Subscription</span>
                <span>₹{info.monthly}/mo</span>
              </div>
              {disc > 0 && (
                <div className="pay-breakdown__row pay-breakdown__row--green">
                  <span>Annual discount ({disc}%)</span>
                  <span>– ₹{info.monthly - info.annual}/mo</span>
                </div>
              )}
              <div className="pay-breakdown__divider"/>
              <div className="pay-breakdown__row pay-breakdown__row--total">
                <span>Total payable</span>
                <span style={{color:info.color}}>₹{amount}/mo</span>
              </div>
            </div>

            {/* Payment method grid (offered securely by Razorpay Checkout) */}
            <div className="pay-methods-label">Pay securely with Razorpay — choose your preferred method</div>
            <div className="pay-methods">
              {METHODS.map(m => (
                <button
                  key={m.id}
                  className={`pay-method ${method===m.id ? "pay-method--active" : ""}`}
                  style={{"--m-color":m.color,"--m-bg":m.bg}}
                  onClick={() => { setMethod(m.id); setStep("form"); setErrorMsg(""); }}
                >
                  <div className="pay-method__logo">
                    <m.Logo />
                  </div>
                  <span className="pay-method__label">{m.label}</span>
                  {method===m.id && (
                    <span className="pay-method__check">✓</span>
                  )}
                </button>
              ))}
            </div>

            {/* Method note — actual payment happens on Razorpay Checkout */}
            {step === "form" && (
              <div className="pay-form-area">
                <div className="pay-form-section">
                  <div className="pay-method-header">
                    <div className="pay-method-logo-lg">
                      <RazorpayLogo />
                    </div>
                    <div>
                      <div className="pay-method-title">{selectedMethod?.label} via Razorpay</div>
                      <div className="pay-method-subtitle">
                        You'll complete payment on Razorpay's secure checkout (UPI, GPay, PhonePe, cards, net banking &amp; wallets).
                      </div>
                    </div>
                  </div>
                  <div className="pay-demo-hint">
                    🔒 FlixStream never sees or stores your card, UPI or banking details.
                  </div>
                  <div className="pay-secure-cards">
                    <VisaLogo /><MastercardLogo /><RuPayLogo />
                    <span>SSL Encrypted</span>
                  </div>
                </div>
              </div>
            )}

            {/* Error (failed / cancelled) */}
            {errorMsg && (
              <div
                role="alert"
                style={{
                  marginTop: 14, padding: "12px 14px", borderRadius: 10, fontSize: 13, lineHeight: 1.5,
                  background: "rgba(229,64,64,0.1)", border: "1px solid rgba(229,64,64,0.35)", color: "#ff9a9a",
                }}
              >
                ❌ {errorMsg}
              </div>
            )}

            {/* Pay Button */}
            <div className="pay-cta-wrap">
              <button
                className="pay-cta"
                style={{ background: `linear-gradient(135deg, ${info.color}, ${info.color}bb)` }}
                onClick={handlePay}
                disabled={loading}
              >
                <div className="pay-cta__method-logo">
                  <RazorpayLogo />
                </div>
                Pay ₹{amount} · Activate {label} with Razorpay
              </button>
            </div>

            <p className="pay-secure">
              🔒 256-bit SSL Encryption &nbsp;·&nbsp; Powered by Razorpay
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;
