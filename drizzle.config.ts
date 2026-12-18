// Inactive platform configuration: commerce migrations use Cloudflare D1.
// Keep the configuration without installing or executing the unused migration CLI.
export default {
  dialect: "postgresql",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    url: process.env["LOVABLE_DB_MIGRATION_URL"] ?? "",
  },
};
