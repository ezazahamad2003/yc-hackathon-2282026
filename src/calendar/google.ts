import { google } from "googleapis";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config();

// ─── OAuth2 Setup ─────────────────────────────────────────────────────────────
// First-time setup: run `npx ts-node scripts/auth-google.ts` to get a
// refresh token, which will be saved to .google-token.json and loaded here.
// ─────────────────────────────────────────────────────────────────────────────

const TOKEN_PATH = path.resolve(process.cwd(), ".google-token.json");

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  "http://localhost:3000/auth/google/callback"
);

function loadCredentials() {
  if (!fs.existsSync(TOKEN_PATH)) return false;
  const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
  oauth2Client.setCredentials(token);
  return true;
}

export function getOAuth2Client() {
  loadCredentials();
  return oauth2Client;
}

export function getAuthUrl(): string {
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: ["https://www.googleapis.com/auth/calendar"],
    prompt: "consent",
  });
}

export async function exchangeCodeForToken(code: string): Promise<void> {
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
  console.log("[Google] Token saved to", TOKEN_PATH);
}

// ─── Calendar Helpers ─────────────────────────────────────────────────────────

const calendar = google.calendar({ version: "v3", auth: oauth2Client });

export interface TimeSlot {
  start: string; // ISO 8601
  end: string;   // ISO 8601
}

/**
 * Check if a time slot is available on the user's primary calendar.
 * Returns true if free, false if busy.
 */
export async function checkAvailability(slot: TimeSlot): Promise<boolean> {
  loadCredentials();

  const res = await calendar.freebusy.query({
    requestBody: {
      timeMin: slot.start,
      timeMax: slot.end,
      items: [{ id: "primary" }],
    },
  });

  const busy = res.data.calendars?.primary?.busy ?? [];
  const isFree = busy.length === 0;

  console.log(
    `[Calendar] Availability ${slot.start} → ${slot.end}: ${isFree ? "FREE" : "BUSY"}`
  );
  return isFree;
}

export interface AppointmentDetails {
  title: string;
  description?: string;
  start: string;  // ISO 8601, e.g. "2026-03-02T14:00:00-05:00"
  end: string;    // ISO 8601
  attendeeEmail?: string;
  timeZone?: string;
}

/**
 * Write a new event to the primary Google Calendar.
 * Returns the event link if successful.
 */
export async function bookAppointment(details: AppointmentDetails): Promise<string> {
  loadCredentials();

  const tz = details.timeZone ?? "America/New_York";

  const event = await calendar.events.insert({
    calendarId: "primary",
    requestBody: {
      summary: details.title,
      description: details.description ?? "",
      start: { dateTime: details.start, timeZone: tz },
      end:   { dateTime: details.end,   timeZone: tz },
      attendees: details.attendeeEmail
        ? [{ email: details.attendeeEmail }]
        : undefined,
    },
  });

  const link = event.data.htmlLink ?? "(no link)";
  console.log(`[Calendar] Event created: ${details.title} → ${link}`);
  return link;
}
