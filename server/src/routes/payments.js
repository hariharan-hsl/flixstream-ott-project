const express = require("express");
const router  = express.Router();
const Payment = require("../models/Payment");
const User    = require("../models/User");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { getRazorpay, getKeyId, verifyCheckoutSignature } = require("../services/razorpay");
const { resolvePlanPrice, addBillingPeriod, VALID_PLANS } = require("../config/plans");

/**
 * Razorpay flow (official SDK + Checkout.js on the client):
 *  1. POST /razorpay/order   — server creates the order at the
 *     server/DB-determined amount and stores a "created" payment.
 *  2. Client opens Razorpay Checkout (UPI, GPay, PhonePe, cards,
 *     net banking, wallets — whatever Razorpay enables).
 *  3. POST /razorpay/verify  — server verifies the HMAC signature,
 *     only then marks success + activates the subscription.
 *  4. POST /razorpay/failure — records failed/cancelled attempts.
 * The Key Secret never leaves the server; the client only ever
 * receives the public Key ID + order id.
 */

// POST /api/payments/razorpay/order
router.post("/razorpay/order", requireAuth, async (req, res) => {
  try {
    const { plan, billingCycle } = req.body || {};
    const resolved = await resolvePlanPrice(plan, billingCycle);
    if (!resolved) {
      return res.status(400).json({ error: "Please choose a valid subscription plan." });
    }

    const razorpay = getRazorpay();
    const receipt = `flix_${String(req.currentUser._id).slice(-8)}_${Date.now()}`.slice(0, 40);
    const order = await razorpay.orders.create({
      amount: Math.round(resolved.amount * 100), // paise
      currency: "INR",
      receipt,
      notes: {
        plan: resolved.plan,
        billingCycle: resolved.billingCycle,
        userId: String(req.currentUser._id),
      },
    });

    const payment = await Payment.create({
      userId: req.currentUser._id,
      userName: req.currentUser.name,
      userEmail: req.currentUser.email,
      plan: resolved.plan,
      amount: resolved.amount,
      currency: "INR",
      method: "razorpay",
      status: "created",
      transactionId: order.id,
      razorpayOrderId: order.id,
      billingCycle: resolved.billingCycle,
    });

    res.status(201).json({
      ok: true,
      keyId: getKeyId(),
      order: { id: order.id, amount: order.amount, currency: order.currency },
      amount: resolved.amount,
      plan: resolved.plan,
      billingCycle: resolved.billingCycle,
      paymentId: payment._id,
    });
  } catch (err) {
    console.error("Razorpay order creation failed:", err?.error?.description || err.message);
    if (err.statusCode === 401) {
      return res.status(502).json({
        error: "Razorpay authentication failed — the RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env do not form a valid pair. Copy both from the same app in Razorpay Dashboard → Settings → API Keys.",
      });
    }
    res.status(502).json({ error: err?.error?.description || "Could not create payment order. Please try again." });
  }
});

// POST /api/payments/razorpay/verify
router.post("/razorpay/verify", requireAuth, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Missing payment details." });
    }

    const payment = await Payment.findOne({
      razorpayOrderId: razorpay_order_id,
      userId: req.currentUser._id,
    });
    if (!payment) return res.status(404).json({ error: "Payment order not found." });

    // Idempotent: re-verifying an already-activated payment is a no-op.
    if (payment.status === "success" && payment.razorpayPaymentId === razorpay_payment_id) {
      const user = await User.findById(req.currentUser._id);
      return res.json({ ok: true, alreadyProcessed: true, payment, user: user.toSafeObject() });
    }
    if (payment.status === "success") {
      return res.status(409).json({ error: "This order has already been processed." });
    }

    if (!verifyCheckoutSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature })) {
      await Payment.findByIdAndUpdate(payment._id, {
        status: "failed",
        failureReason: "Signature verification failed",
      });
      return res.status(400).json({ error: "Payment verification failed. If money was deducted, it will be refunded by Razorpay." });
    }

    // Cross-check with Razorpay (method/status) — best effort, signature
    // above is the source of truth for activation.
    let method = payment.method || "razorpay";
    try {
      const fetched = await getRazorpay().payments.fetch(razorpay_payment_id);
      if (fetched && fetched.method) method = fetched.method;
      if (fetched && fetched.order_id && fetched.order_id !== razorpay_order_id) {
        return res.status(400).json({ error: "Payment does not belong to this order." });
      }
    } catch {
      // SDK fetch unavailable — signature already verified, continue.
    }

    const expiresAt = addBillingPeriod(new Date(), payment.billingCycle);

    // Atomically claim the payment so duplicates cannot double-activate.
    // A valid signature may arrive after an earlier failed attempt on the
    // same order (the user retried inside the same Checkout session), so
    // "failed"/"cancelled" may legitimately become "success" here — the
    // verified signature from Razorpay is the source of truth.
    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $in: ["created", "pending", "failed", "cancelled"] } },
      {
        $set: {
          status: "success",
          method,
          transactionId: razorpay_payment_id,
          razorpayPaymentId: razorpay_payment_id,
          subscriptionExpiresAt: expiresAt,
          failureReason: "",
        },
      },
      { new: true }
    );
    if (!claimed) {
      const fresh = await Payment.findById(payment._id);
      if (fresh && fresh.status === "success") {
        const user = await User.findById(req.currentUser._id);
        return res.json({ ok: true, alreadyProcessed: true, payment: fresh, user: user.toSafeObject() });
      }
      return res.status(409).json({ error: "This payment has already been processed." });
    }

    const user = await User.findByIdAndUpdate(
      req.currentUser._id,
      {
        plan: claimed.plan,
        subscriptionStatus: "active",
        subscriptionStartedAt: new Date(),
        subscriptionExpiresAt: expiresAt,
      },
      { new: true }
    );

    res.json({ ok: true, payment: claimed, user: user.toSafeObject() });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Payment verification failed." });
  }
});

// POST /api/payments/razorpay/failure — failed or dismissed checkout
router.post("/razorpay/failure", requireAuth, async (req, res) => {
  try {
    const { razorpay_order_id, reason } = req.body || {};
    if (!razorpay_order_id) return res.status(400).json({ error: "Missing order id." });
    const status = reason === "dismissed" ? "cancelled" : "failed";
    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId: razorpay_order_id, userId: req.currentUser._id, status: { $in: ["created", "pending"] } },
      { $set: { status, failureReason: String(reason || "Payment failed").slice(0, 300) } },
      { new: true }
    );
    res.json({ ok: true, payment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments/history — own payments (admin may pass ?userId=)
router.get("/history", requireAuth, async (req, res) => {
  try {
    const filter = {};
    filter.userId = req.currentUser.role === "admin" && req.query.userId
      ? req.query.userId
      : req.currentUser._id;
    if (req.query.status) filter.status = req.query.status;
    const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ ok: true, payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments (admin – all payments)
router.get("/", requireAdmin, async (req, res) => {
  try {
    const { search, status, plan } = req.query;
    const filter = {};
    if (status && ["success", "failed", "pending", "created", "cancelled"].includes(status)) filter.status = status;
    if (plan && VALID_PLANS.includes(plan)) filter.plan = plan;
    if (search) {
      const rx = { $regex: String(search), $options: "i" };
      filter.$or = [{ userName: rx }, { userEmail: rx }, { transactionId: rx }, { razorpayOrderId: rx }];
    }
    const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(500);
    const totalRevenue = payments.filter((p) => p.status === "success").reduce((s, p) => s + p.amount, 0);
    res.json({ ok: true, payments, total: payments.length, totalRevenue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
