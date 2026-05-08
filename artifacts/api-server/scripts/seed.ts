import {
  db,
  contactsTable,
  callLogsTable,
  calendarEventsTable,
  emailsTable,
  projectFoldersTable,
  notesTable,
  profileTable,
} from "@workspace/db";
import { sql } from "drizzle-orm";

function hoursAgo(h: number) {
  const d = new Date();
  d.setMinutes(d.getMinutes() - Math.round(h * 60));
  return d;
}
function hoursFromNow(h: number) {
  const d = new Date();
  d.setMinutes(d.getMinutes() + Math.round(h * 60));
  return d;
}
function todayAt(hour: number, minute = 0) {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
}
function daysFromNow(d: number, hour = 9, minute = 0) {
  const dt = new Date();
  dt.setDate(dt.getDate() + d);
  dt.setHours(hour, minute, 0, 0);
  return dt;
}

async function main() {
  console.log("Wiping...");
  await db.execute(sql`TRUNCATE contacts, call_logs, calendar_events, emails, project_folders, notes, profile RESTART IDENTITY CASCADE`);

  console.log("Profile...");
  await db.insert(profileTable).values({
    ownerName: "Anthony R. Tyler",
    businessName: "Tyler AI Solutions, LLC",
    email: "tyleraisolutions@gmail.com",
    phone: "803-795-8942",
    location: "Elgin, SC",
    website: "http://tyler-buisness-solutions.replit.app",
    defaultEmailClient: "default",
  });

  console.log("Contacts...");
  const contacts = await db
    .insert(contactsTable)
    .values([
      {
        name: "Marcus Whitfield",
        phone: "803-555-0142",
        email: "marcus@whitfieldlaw.com",
        address: "212 Main St, Columbia, SC 29201",
        company: "Whitfield Law Group",
        notes: "Interested in AI intake automation for the firm.",
      },
      {
        name: "Dana Holcombe",
        phone: "803-555-0188",
        email: "dana@holcombeclinic.com",
        address: "401 Hampton St, Columbia, SC 29201",
        company: "Holcombe Family Clinic",
        notes: "Wants to streamline patient scheduling.",
      },
      {
        name: "Reggie Patterson",
        phone: "803-555-0107",
        email: "reggie@pattersonbuilds.com",
        address: "57 Industrial Park Rd, Elgin, SC 29045",
        company: "Patterson Builds LLC",
        notes: "Active client. Custom CRM rollout in progress.",
      },
      {
        name: "Sandra Choi",
        phone: "803-555-0179",
        email: "schoi@choiwealth.com",
        address: "1110 Lady St, Columbia, SC 29201",
        company: "Choi Wealth Advisors",
        notes: "Quarterly review scheduled. Likes brief updates.",
      },
      {
        name: "Brent Olsson",
        phone: "803-555-0163",
        email: "brent@olssonfreight.com",
        address: "9 Logistics Way, West Columbia, SC 29170",
        company: "Olsson Freight",
        notes: "Considering route-optimization pilot.",
      },
      {
        name: "Imani Reeves",
        phone: "803-555-0124",
        email: "imani@reevesgroup.org",
        address: "880 Assembly St, Columbia, SC 29201",
        company: "Reeves Nonprofit Group",
        notes: "Grant-writing assistant rollout.",
      },
      {
        name: "Tom Bridger",
        phone: "803-555-0151",
        email: "tom@bridgerautomotive.com",
        address: "33 Two Notch Rd, Columbia, SC 29204",
        company: "Bridger Automotive",
        notes: "Customer-feedback automation pilot.",
      },
      {
        name: "Helena Marsh",
        phone: "843-555-0193",
        email: "helena@marshvineyards.com",
        address: "12 Vineyard Ln, Charleston, SC 29401",
        company: "Marsh Vineyards",
        notes: "Wants email-marketing copilot.",
      },
    ])
    .returning();
  const byName = (n: string) => contacts.find((c) => c.name === n)!;

  console.log("Call logs...");
  await db.insert(callLogsTable).values([
    {
      contactId: byName("Reggie Patterson").id,
      contactName: "Reggie Patterson",
      phoneNumber: "803-555-0107",
      direction: "incoming",
      status: "completed",
      durationSeconds: 18 * 60,
      notes: "Walked through CRM dashboard. Wants two more user seats.",
      followUpRequired: true,
      followUpAt: daysFromNow(2, 10),
      occurredAt: todayAt(8, 45),
    },
    {
      contactName: "Unknown caller",
      phoneNumber: "803-555-0211",
      direction: "incoming",
      status: "missed",
      durationSeconds: 0,
      followUpRequired: true,
      followUpAt: todayAt(15, 0),
      occurredAt: todayAt(9, 17),
    },
    {
      contactId: byName("Sandra Choi").id,
      contactName: "Sandra Choi",
      phoneNumber: "803-555-0179",
      direction: "outgoing",
      status: "voicemail",
      durationSeconds: 35,
      notes: "Left a message about Q2 review prep.",
      followUpRequired: true,
      followUpAt: daysFromNow(1, 14),
      occurredAt: hoursAgo(2),
    },
    {
      contactId: byName("Marcus Whitfield").id,
      contactName: "Marcus Whitfield",
      phoneNumber: "803-555-0142",
      direction: "outgoing",
      status: "completed",
      durationSeconds: 22 * 60,
      notes: "Reviewed pricing tiers. Sending proposal tomorrow.",
      followUpRequired: false,
      occurredAt: hoursAgo(4),
    },
    {
      contactId: byName("Tom Bridger").id,
      contactName: "Tom Bridger",
      phoneNumber: "803-555-0151",
      direction: "incoming",
      status: "completed",
      durationSeconds: 9 * 60,
      notes: "Confirmed pilot launch next Tuesday.",
      followUpRequired: false,
      occurredAt: hoursAgo(26),
    },
    {
      contactId: byName("Brent Olsson").id,
      contactName: "Brent Olsson",
      phoneNumber: "803-555-0163",
      direction: "outgoing",
      status: "scheduled",
      durationSeconds: 0,
      notes: "Discovery call to walk through routing pilot.",
      followUpRequired: true,
      followUpAt: daysFromNow(3, 11),
      occurredAt: daysFromNow(3, 11),
    },
  ]);

  console.log("Calendar...");
  await db.insert(calendarEventsTable).values([
    {
      title: "Daily planning block",
      description: "Review priorities, inbox, and AI briefing.",
      location: "Home office",
      category: "focus",
      startsAt: todayAt(8, 0),
      endsAt: todayAt(8, 30),
      allDay: false,
    },
    {
      title: "Client check-in: Patterson Builds",
      description: "Walk through new CRM dashboards and gather feedback.",
      location: "Zoom",
      attendees: "Reggie Patterson",
      category: "client",
      startsAt: todayAt(10, 0),
      endsAt: todayAt(10, 45),
      allDay: false,
    },
    {
      title: "Discovery call: Whitfield Law Group",
      description: "Intake automation scope and pricing.",
      location: "Phone",
      attendees: "Marcus Whitfield",
      category: "prospect",
      startsAt: todayAt(13, 30),
      endsAt: todayAt(14, 15),
      allDay: false,
    },
    {
      title: "Build session: Holcombe scheduling agent",
      description: "Code review and demo prep.",
      location: "Home office",
      category: "deep work",
      startsAt: todayAt(15, 0),
      endsAt: todayAt(17, 0),
      allDay: false,
    },
    {
      title: "Marsh Vineyards copy review",
      description: "Walk through draft email cadence.",
      location: "Zoom",
      attendees: "Helena Marsh",
      category: "client",
      startsAt: daysFromNow(1, 9, 30),
      endsAt: daysFromNow(1, 10, 15),
      allDay: false,
    },
    {
      title: "Choi Wealth quarterly review",
      attendees: "Sandra Choi",
      category: "client",
      startsAt: daysFromNow(2, 14),
      endsAt: daysFromNow(2, 15),
      allDay: false,
    },
    {
      title: "Olsson Freight discovery",
      attendees: "Brent Olsson",
      category: "prospect",
      startsAt: daysFromNow(3, 11),
      endsAt: daysFromNow(3, 12),
      allDay: false,
    },
    {
      title: "Reeves grant writing demo",
      attendees: "Imani Reeves",
      category: "client",
      startsAt: daysFromNow(4, 10),
      endsAt: daysFromNow(4, 11),
      allDay: false,
    },
  ]);

  console.log("Emails...");
  await db.insert(emailsTable).values([
    {
      fromName: "Marcus Whitfield",
      fromEmail: "marcus@whitfieldlaw.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Proposal questions before today's call",
      body: "Anthony,\n\nA few quick items before our 1:30 call. We need clarity on the intake-form integration timeline, security review for client data, and pricing for two additional matter-types.\n\nAlso — can the assistant route urgent matters to a paralegal queue?\n\nThanks,\nMarcus",
      preview: "A few quick items before our 1:30 call.",
      priority: "urgent",
      category: "prospect",
      read: false,
      starred: true,
      archived: false,
      aiSummary: "Marcus needs answers on timeline, security, pricing, and urgent-matter routing before today's 1:30 call.",
      receivedAt: hoursAgo(1.5),
    },
    {
      fromName: "Reggie Patterson",
      fromEmail: "reggie@pattersonbuilds.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Need 2 more seats on the dashboard",
      body: "Anthony — adding two project managers next week. Can you provision two more seats and send me the onboarding link? Appreciate it.\n\nReggie",
      preview: "Adding two project managers next week.",
      priority: "high",
      category: "client",
      read: false,
      starred: false,
      archived: false,
      aiSummary: "Active client needs two new dashboard seats provisioned this week.",
      receivedAt: hoursAgo(3),
    },
    {
      fromName: "Dana Holcombe",
      fromEmail: "dana@holcombeclinic.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Re: Scheduling agent — go-live readiness",
      body: "Thanks for the update. Front-desk team likes the test calls. Let's plan the soft launch for next Tuesday morning. I'll have Brenda available by phone.\n\n— Dana",
      preview: "Front-desk team likes the test calls.",
      priority: "high",
      category: "client",
      read: false,
      starred: false,
      archived: false,
      aiSummary: "Dana approves Tuesday soft launch for the scheduling agent. Brenda available on the day.",
      receivedAt: hoursAgo(5),
    },
    {
      fromName: "Brent Olsson",
      fromEmail: "brent@olssonfreight.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Discovery agenda",
      body: "Anthony, here's what we want to cover Wednesday: route inputs, driver-app integration, ROI examples from similar fleets. We have 60 minutes.\n\nBrent",
      preview: "Discovery agenda for Wednesday.",
      priority: "normal",
      category: "prospect",
      read: false,
      starred: false,
      archived: false,
      aiSummary: "Brent shared the agenda for Wednesday's discovery: routing, driver app, ROI references.",
      receivedAt: hoursAgo(8),
    },
    {
      fromName: "Sandra Choi",
      fromEmail: "schoi@choiwealth.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Quarterly review — quick prep doc?",
      body: "Hi Anthony — could you send a one-pager of usage stats and wins before Thursday? Helps me run the meeting tighter. Thank you.\n\nSandra",
      preview: "Could you send a one-pager before Thursday?",
      priority: "high",
      category: "client",
      read: true,
      starred: false,
      archived: false,
      aiSummary: "Sandra requests a one-page usage and wins recap before Thursday's quarterly review.",
      receivedAt: hoursAgo(20),
    },
    {
      fromName: "Helena Marsh",
      fromEmail: "helena@marshvineyards.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Loved the first draft",
      body: "The cadence reads beautifully. Two small tweaks attached. Excited to push this live.\n\nHelena",
      preview: "Loved the first draft of the email cadence.",
      priority: "normal",
      category: "client",
      read: true,
      starred: false,
      archived: false,
      aiSummary: "Helena approves the email cadence with two minor edits.",
      receivedAt: hoursAgo(28),
    },
    {
      fromName: "Imani Reeves",
      fromEmail: "imani@reevesgroup.org",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Grant deadline shift",
      body: "Anthony, the foundation moved the deadline up by 10 days. We need the assistant tuned for the new cadence by next Friday. Possible?\n\nImani",
      preview: "Foundation moved the deadline up by 10 days.",
      priority: "urgent",
      category: "client",
      read: false,
      starred: true,
      archived: false,
      aiSummary: "Grant deadline accelerated by 10 days. Imani needs the assistant retuned by next Friday.",
      receivedAt: hoursAgo(12),
    },
    {
      fromName: "Replit Billing",
      fromEmail: "billing@replit.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Your monthly invoice is ready",
      body: "Your invoice for the period is attached. No action required.",
      preview: "Your invoice for the period is attached.",
      priority: "low",
      category: "billing",
      read: false,
      starred: false,
      archived: false,
      receivedAt: hoursAgo(36),
    },
    {
      fromName: "AI Weekly",
      fromEmail: "newsletter@aiweekly.dev",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "This week in applied AI",
      body: "Top stories on agentic workflows, evals, and a new open-source voice stack.",
      preview: "Top stories on agentic workflows.",
      priority: "low",
      category: "newsletter",
      read: false,
      starred: false,
      archived: false,
      receivedAt: hoursAgo(48),
    },
    {
      fromName: "Tom Bridger",
      fromEmail: "tom@bridgerautomotive.com",
      toEmail: "tyleraisolutions@gmail.com",
      subject: "Pilot kickoff Tuesday",
      body: "Confirmed for Tuesday at 9. Service advisors briefed. Looking forward to it.\n\nTom",
      preview: "Confirmed for Tuesday at 9.",
      priority: "normal",
      category: "client",
      read: true,
      starred: false,
      archived: false,
      aiSummary: "Bridger Automotive pilot kickoff is set for Tuesday 9 AM.",
      receivedAt: hoursAgo(54),
    },
  ]);

  console.log("Project folders + notes...");
  const root = await db
    .insert(projectFoldersTable)
    .values({ name: "New Projects", parentId: null, color: "#1f3a93" })
    .returning();
  const newProjects = root[0]!;

  const subFolders = await db
    .insert(projectFoldersTable)
    .values([
      { name: "Whitfield Law — Intake Agent", parentId: newProjects.id, color: "#0ea5e9" },
      { name: "Holcombe Clinic — Scheduling Agent", parentId: newProjects.id, color: "#22c55e" },
      { name: "Patterson Builds — CRM v2", parentId: newProjects.id, color: "#f59e0b" },
      { name: "Marsh Vineyards — Email Copilot", parentId: newProjects.id, color: "#a855f7" },
      { name: "Internal — Operations", parentId: newProjects.id, color: "#64748b" },
    ])
    .returning();

  const internal = subFolders.find((f) => f.name.startsWith("Internal"))!;
  const playbooks = await db
    .insert(projectFoldersTable)
    .values({ name: "Playbooks", parentId: internal.id, color: "#94a3b8" })
    .returning();

  await db.insert(notesTable).values([
    {
      folderId: subFolders[0]!.id,
      title: "Intake routing rules",
      content:
        "Goal: triage new client inquiries into Personal Injury, Estate, and Corporate queues. Urgent matters route to a paralegal pod within 15 minutes. Source-of-truth is Clio. Need read scope only for v1.",
    },
    {
      folderId: subFolders[1]!.id,
      title: "Soft-launch checklist",
      content:
        "1. Verify after-hours voicemail capture\n2. Confirm provider availability sync\n3. Run 5 test calls with Brenda Monday afternoon\n4. Email patients an opt-in notice 48h ahead\n5. Monitor first-day handoffs hourly",
    },
    {
      folderId: subFolders[2]!.id,
      title: "Seat expansion plan",
      content:
        "Reggie wants two more PMs by Friday. Provision under Patterson tenant, default role Project Manager. Send onboarding email and Loom walkthrough.",
    },
    {
      folderId: subFolders[3]!.id,
      title: "Voice & tone notes",
      content:
        "Warm, slightly literary, never salesy. Lead with the wine experience. Avoid superlatives. Always close with a single, clear CTA.",
    },
    {
      folderId: playbooks[0]!.id,
      title: "Discovery call template",
      content:
        "Open with their language. 5 questions: current process, biggest weekly time sink, dream outcome, who else needs to be in the room, what 'good' looks like in 90 days.",
    },
    {
      folderId: newProjects.id,
      title: "Q2 priorities (read every Monday)",
      content:
        "1. Land Whitfield as paying client\n2. Holcombe go-live without surprises\n3. Patterson upsell to enterprise tier\n4. Hire one part-time assistant by June 1\n5. Publish two case studies",
    },
  ]);

  console.log("Done.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
