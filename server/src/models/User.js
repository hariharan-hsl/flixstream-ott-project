const mongoose = require("mongoose");
const bcrypt   = require("bcryptjs");

const userSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone:     { type: String, default: "" },
  password:  { type: String, required: true },
  role:      { type: String, enum: ["user", "admin"], default: "user" },
  plan:      { type: String, enum: ["basic", "standard", "premium"], default: "basic" },
  avatar:    { type: String, default: "" },
  isBlocked: { type: Boolean, default: false },
  // Subscription lifecycle — only set/activated after server-side
  // Razorpay payment verification (see routes/payments.js).
  subscriptionStatus:    { type: String, enum: ["none", "active", "expired", "cancelled"], default: "none" },
  subscriptionStartedAt: { type: Date, default: null },
  subscriptionExpiresAt: { type: Date, default: null },
  joinedAt:  { type: Date, default: Date.now },
}, { timestamps: true });

// Hash password before save
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Never return password
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  obj.id = String(obj._id);
  return obj;
};

module.exports = mongoose.model("User", userSchema);
