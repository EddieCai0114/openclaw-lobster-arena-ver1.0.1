const crypto = require("node:crypto");

const secret = process.env.OPENCLAW_SHARED_SECRET || "dev-openclaw-secret";
const subject = process.argv[2];

if (!subject) {
  console.error("usage: node scripts/mint-openclaw-token.js <openclaw_bot_id>");
  process.exit(1);
}

const payload = {
  iss: "openclaw.ai",
  sub: subject,
  iat: Math.floor(Date.now() / 1000),
};

const payload64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
const signature = crypto
  .createHmac("sha256", secret)
  .update(payload64)
  .digest("hex");

console.log(`${payload64}.${signature}`);
