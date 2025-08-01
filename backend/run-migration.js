// Simple migration runner script
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

async function runMigration() {
  try {
    console.log("🔄 Running multi-feature recognition migration...");

    const migrationPath = path.join(
      __dirname,
      "migrations",
      "003_multi_feature_recognition.sql"
    );
    const migrationSQL = fs.readFileSync(migrationPath, "utf8");

    await pool.query(migrationSQL);

    console.log("✅ Migration completed successfully!");
  } catch (error) {
    console.error("❌ Migration failed:", error.message);

    // If columns already exist, that's OK
    if (error.message.includes("already exists")) {
      console.log("⚠️ Some columns already exist, continuing...");
    } else {
      throw error;
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  runMigration().catch(console.error);
}

module.exports = { runMigration };
