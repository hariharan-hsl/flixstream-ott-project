const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema({
  name:        { type: String, required: true, unique: true, trim: true },
  slug:        { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, default: "" },
  icon:        { type: String, default: "🎬" },
  color:       { type: String, default: "#e50914" },
  image:       { type: String, default: "" }, // cover art, e.g. /uploads/categories/action.jpg
  isActive:    { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model("Category", categorySchema);
