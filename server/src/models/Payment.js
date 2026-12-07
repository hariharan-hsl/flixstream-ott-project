const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  userId:          { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  userName:        { type: String, default: "" },
  userEmail:       { type: String, default: "" },
  plan:            { type: String, enum: ["basic", "standard", "premium"], required: true },
  amount:          { type: Number, required: true }, // INR, server-determined
  currency:        { type: String, default: "INR" },
  method:          { type: String, default: "razorpay" },
  status:          { type: String, enum: ["created", "success", "failed", "pending", "cancelled"], default: "created", index: true },
  // transactionId mirrors the Razorpay payment id once paid (order id while pending).
  transactionId:   { type: String, required: true, unique: true },
  razorpayOrderId:   { type: String, unique: true, sparse: true, index: true },
  razorpayPaymentId: { type: String, unique: true, sparse: true, index: true },
  billingCycle:    { type: String, enum: ["monthly", "annual"], default: "monthly" },
  subscriptionExpiresAt: { type: Date, default: null },
  failureReason:   { type: String, default: "" },
  note:            { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("Payment", paymentSchema);
