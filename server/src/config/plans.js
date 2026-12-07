const Subscription = require("../models/Subscription");

/**
 * Canonical fallback prices (INR). These mirror the seeded Subscription
 * documents; when a plan exists in MongoDB its price wins, so amounts
 * charged by Razorpay always come from the server/database — never
 * from values sent by the browser.
 */
const FALLBACK_PLANS = {
  basic:    { slug: "basic",    name: "Basic",    price: 149, annualPrice: 99 },
  standard: { slug: "standard", name: "Standard", price: 499, annualPrice: 349 },
  premium:  { slug: "premium",  name: "Premium",  price: 699, annualPrice: 499 },
};

const VALID_PLANS = Object.keys(FALLBACK_PLANS);

/**
 * Returns { plan, amount, billingCycle } for a slug + cycle, or null
 * when the plan/cycle is invalid or the plan is inactive in the DB.
 */
async function resolvePlanPrice(slug, billingCycle = "monthly") {
  const plan = String(slug || "").toLowerCase();
  const cycle = billingCycle === "annual" ? "annual" : "monthly";
  if (!VALID_PLANS.includes(plan)) return null;

  const fallback = FALLBACK_PLANS[plan];
  let amount = cycle === "annual" ? fallback.annualPrice : fallback.price;
  let name = fallback.name;

  try {
    const doc = await Subscription.findOne({ slug: plan });
    if (doc) {
      if (doc.isActive === false) return null;
      name = doc.name || name;
      const dbAmount = cycle === "annual" ? doc.annualPrice : doc.price;
      if (Number(dbAmount) > 0) amount = Number(dbAmount);
    }
  } catch {
    // DB lookup failed — fall back to canonical server-side prices.
  }

  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { plan, name, amount, billingCycle: cycle };
}

function addBillingPeriod(date, billingCycle) {
  const d = new Date(date);
  if (billingCycle === "annual") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

module.exports = { FALLBACK_PLANS, VALID_PLANS, resolvePlanPrice, addBillingPeriod };
