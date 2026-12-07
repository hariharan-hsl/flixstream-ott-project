const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  slug:        { type: String, required: true, unique: true },
  price:       { type: Number, required: true },
  annualPrice: { type: Number, default: 0 },
  currency:    { type: String, default: "INR" },
  color:       { type: String, default: "#e50914" },
  icon:        { type: String, default: "🎬" },
  description: { type: String, default: "" },
  features:    [{ text: String, included: Boolean }],
  maxScreens:  { type: Number, default: 1 },
  quality:     { type: String, default: "HD" },
  isActive:    { type: Boolean, default: true },
  isPopular:   { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model("Subscription", subscriptionSchema);
