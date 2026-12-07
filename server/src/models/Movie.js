const mongoose = require("mongoose");

const movieSchema = new mongoose.Schema({
  title:       { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  poster:      { type: String, default: "" },
  backdrop:    { type: String, default: "" },
  trailerUrl:  { type: String, default: "" },
  category:    { type: String, default: "Action" },
  year:        { type: Number, default: 2024, min: 1900, max: 2035 },
  language:    { type: String, default: "English" },
  duration:    { type: String, default: "" },
  rating:      { type: Number, default: 0, min: 0, max: 10 },
  type:        { type: String, enum: ["movie", "tv"], default: "movie" },
  featured:    { type: Boolean, default: false },
  director:    { type: String, default: "" },
  platform:    { type: String, default: "" },
  cast:        [{ name: String, role: String, photo: String }],
  genre:       [String],
}, { timestamps: true });

module.exports = mongoose.model("Movie", movieSchema);
