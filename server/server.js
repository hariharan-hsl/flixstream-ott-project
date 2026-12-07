require("dotenv").config();

const app = require("./src/app");
const { connectDatabase } = require("./src/config/database");

const PORT = process.env.PORT || 5000;

connectDatabase()
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });
