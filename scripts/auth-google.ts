/**
 * One-time Google Calendar auth flow.
 * Run: npx ts-node scripts/auth-google.ts
 * Then open the printed URL in your browser.
 * After consent, the callback will save .google-token.json automatically
 * (requires the Express server to be running on port 3000).
 */
import { getAuthUrl } from "../src/calendar/google";

const url = getAuthUrl();
console.log("\n📅 Google Calendar Auth\n");
console.log("1. Make sure the server is running: npm run dev");
console.log("2. Open this URL in your browser:\n");
console.log("   " + url);
console.log("\nAfter approving, the token will be saved automatically.");
