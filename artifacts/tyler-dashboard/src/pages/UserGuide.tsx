import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Printer, Download } from "lucide-react";
import { useGetProfile } from "@workspace/api-client-react";

export default function UserGuide() {
  const { data: profile } = useGetProfile();

  const handlePrint = () => {
    window.print();
  };

  const today = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Action bar — hidden when printing */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Guide</h1>
          <p className="text-muted-foreground">
            How to get the most out of your Yellow Rose Swag & Design, LLC dashboard.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handlePrint} variant="outline" data-testid="button-print-guide">
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
          <Button onClick={handlePrint} data-testid="button-save-pdf">
            <Download className="w-4 h-4 mr-2" />
            Save as PDF
          </Button>
        </div>
      </div>

      {/* Cover page — full bleed on print, page-break after */}
      <Card className="print-area cover-page relative overflow-hidden border-0 shadow-xl bg-gradient-to-br from-[#0b1733] via-[#142454] to-[#1f2f6b] text-white print:shadow-none">
        {/* decorative corner flourishes */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 border border-amber-300/30 m-6 rounded-md" />

        <div className="relative px-10 py-16 print:py-12 flex flex-col items-center text-center min-h-[60vh] print:min-h-[80vh] justify-between gap-10">
          <div className="flex flex-col items-center gap-4">
            <div className="text-xs uppercase tracking-[0.4em] text-amber-300/90">
              Owner's Operating Manual
            </div>
            <img
              src={`${import.meta.env.BASE_URL}tyler-ai-logo.png`}
              alt="Yellow Rose Swag & Design Logo"
              className="w-44 h-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.4)] print:w-36"
            />
          </div>

          <div className="space-y-3">
            <h1 className="text-5xl print:text-4xl font-bold tracking-tight leading-tight">
              Yellow Rose
              <br />
              <span className="text-amber-300">Swag &amp; Design, LLC</span>
            </h1>
            <p className="text-xl print:text-lg text-white/80 italic">
              Dashboard &amp; Operations Guide
            </p>
            <div className="mx-auto h-[2px] w-24 bg-amber-300/70 mt-2" />
          </div>

          <div className="space-y-1">
            <p className="text-base text-white/90">
              Prepared for{" "}
              <span className="font-semibold text-amber-200">
                {profile?.ownerName ?? "Seger L. Tyler"}
              </span>
            </p>
            <p className="text-sm text-white/70">{today} · Elgin, SC</p>
            <p className="text-sm text-white/70">
              yellowroseswag@gmail.com · 318-829-7479
            </p>
          </div>

          <div className="w-full max-w-md text-left bg-white/5 border border-white/10 rounded-md p-5 backdrop-blur-sm">
            <div className="text-xs uppercase tracking-[0.3em] text-amber-300/90 mb-3">
              What's Inside
            </div>
            <ul className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-sm text-white/85 list-none pl-0">
              <li>1. Getting Started</li>
              <li>2. Dashboard</li>
              <li>3. Inbox &amp; Email</li>
              <li>4. Calendar</li>
              <li>5. Contacts</li>
              <li>6. Calls</li>
              <li>7. Projects &amp; Notes</li>
              <li>8. Invoices</li>
              <li>8.6 Production Board</li>
              <li>8.7 Inventory</li>
              <li>9. Documents</li>
              <li>10. AI Secretary</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Printable guide */}
      <Card className="print-area">
        <CardHeader className="text-center border-b">
          <div className="flex flex-col items-center gap-2">
            <img
              src={`${import.meta.env.BASE_URL}tyler-ai-logo.png`}
              alt="Yellow Rose Swag & Design Logo"
              className="w-32 h-auto print:w-24"
            />
            <CardTitle className="text-2xl print:text-xl">
              Yellow Rose Swag & Design, LLC — Dashboard User Guide
            </CardTitle>
            <p className="text-base text-foreground/80">
              Prepared for {profile?.ownerName ?? "Seger L. Tyler"} · {today}
            </p>
          </div>
        </CardHeader>

        <CardContent className="prose prose-base dark:prose-invert max-w-none pt-6 print:pt-4 prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground prose-strong:text-foreground">
          <Section title="1. Getting Started">
            <p>
              Welcome to your private business dashboard. This is a single place to keep
              track of email replies, your calendar, contacts, calls, projects,
              your personal builds, and your AI secretary. The dashboard is locked to your Google account
              (<code>yellowroseswag@gmail.com</code>) — no one else can sign in.
            </p>
            <ul>
              <li>
                <strong>Sign in:</strong> Visit your dashboard URL and click
                "Sign in with Replit." You will be taken through Google sign-in.
              </li>
              <li>
                <strong>Sign out:</strong> Use the user menu in the top-right of any page.
              </li>
              <li>
                <strong>Best browser:</strong> Chrome, Edge, or Safari on a desktop or
                laptop. The dashboard also works on phones, but the larger screen makes
                long lists easier to read.
              </li>
            </ul>
          </Section>

          <Section title="1.5 Quick Add (top bar)">
            <p>
              On every page you'll see a <strong>Quick Add</strong> button in the top
              right. It opens a small menu with four shortcuts so you can capture
              something without first navigating to its page:
            </p>
            <ul>
              <li>
                <strong>New Event</strong> — opens a small form for title, start/end
                time, location, and notes. Saving it adds the event to your calendar
                and pushes it to Google Calendar, then jumps you to the Calendar page.
              </li>
              <li>
                <strong>New Contact</strong> — name, company, email, phone, notes.
                Saves to your CRM and jumps to the Contacts page.
              </li>
              <li>
                <strong>Log Call</strong> — record who you spoke with, the number,
                direction (incoming/outgoing/missed), status, when, duration in
                minutes, and notes. Saves to your call log and jumps to the Calls page.
              </li>
              <li>
                <strong>New Note</strong> — title, an optional project to file it
                under, and the content. Jumps to the Projects page where you can keep
                editing.
              </li>
            </ul>
          </Section>

          <Section title="2. The Dashboard (home page)">
            <p>
              The home page is your daily overview. At a glance you can see:
            </p>
            <ul>
              <li>
                <strong>Today's schedule</strong> — your next calendar events,
                pulled from every connected calendar. A small colored dot in front
                of each title shows which calendar it came from
                (<span className="inline-block w-2 h-2 rounded-full bg-amber-500 align-middle" /> Yellow Rose).
              </li>
              <li>
                <strong>Priority inbox</strong> — emails the AI has flagged as needing
                your attention soonest.
              </li>
              <li>
                <strong>Active projects</strong> — what's in motion and where each one
                stands.
              </li>
              <li>
                <strong>Recent activity</strong> — the latest calls, contacts, and
                secretary notes.
              </li>
            </ul>
            <p>
              Tip: Click any card title to jump straight to the full page for that area.
            </p>
          </Section>

          <Section title="3. Inbox">
            <p>
              The Inbox shows messages grouped by priority (High, Normal, Low). Each
              email shows who it's from, the subject, and a short summary.
            </p>
            <h4>Reading and triaging</h4>
            <ul>
              <li>
                <strong>Triage:</strong> The AI runs automatically every few minutes to
                re-rank messages based on urgency. You don't need to do anything.
              </li>
              <li>
                <strong>Manual re-triage:</strong> Click the small refresh icon on any
                email to ask the AI to re-evaluate it.
              </li>
            </ul>
            <h4>Replying with AI assistance</h4>
            <ol>
              <li>Click <strong>Reply</strong> on any email.</li>
              <li>
                The AI will draft a polite, on-brand response in a few seconds. The draft
                appears in the dialog automatically.
              </li>
              <li>
                Edit the subject and body until you're happy. Nothing is sent until you
                press the send button.
              </li>
              <li>
                Click <strong>Send via Gmail</strong>. The message goes out from your
                real Gmail account, just as if you'd written it there.
              </li>
            </ol>
            <h4>Composing a fresh email</h4>
            <p>
              Click <strong>Compose</strong> at the top of the Inbox to open a blank
              dialog. Fill in the recipient, subject, and message, then send.
            </p>
            <h4>Removing an email from the Inbox</h4>
            <p>
              Click the <strong>Delete</strong> button on the right side of any email
              card. After confirming, the message disappears from your dashboard Inbox
              and is moved to the <strong>Recycle Bin</strong> (see section 10). This
              does <em>not</em> delete the original message from your real Gmail
              account — it just hides it from this dashboard view.
            </p>
            <h4>What about reading new mail?</h4>
            <p>
              The dashboard is currently set up in <strong>send-only mode</strong> for
              Gmail. You'll continue reading and sorting incoming mail in Gmail itself,
              and use this dashboard for AI-assisted replies and outbound messages. (See
              "Future upgrades" at the end of this guide if you want to change that.)
            </p>
          </Section>

          <Section title="4. Calendar">
            <p>
              The Calendar page shows your Google Calendar events. Use the date selector
              at the top to move between days or weeks.
            </p>
            <h4>Multiple calendars in one view</h4>
            <p>
              The dashboard pulls events from <strong>every Google calendar</strong>
              {" "}you have access to — your business calendar
              (<code>yellowroseswag@gmail.com</code>) and any shared calendars (like
              Family). Holiday and birthday calendars are filtered out automatically
              so they don't clutter the view.
            </p>
            <p>
              Each event card carries a small colored badge in the top-right that
              tells you which calendar the event came from:
            </p>
            <ul>
              <li>
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500 align-middle mr-2" />
                <strong>Yellow Rose</strong> — events from
                {" "}<code>yellowroseswag@gmail.com</code>.
              </li>
              <li>
                Other shared calendars get their own neutral badge with the calendar's
                name.
              </li>
            </ul>
            <p>
              If the same meeting shows up on more than one calendar you have access to,
              the dashboard collapses it down to a <strong>single card</strong>{" "}
              automatically — no duplicates cluttering your day.
            </p>
            <h4>Auto-sync</h4>
            <p>
              The dashboard pulls fresh events from Google Calendar
              <strong> every 10 minutes</strong> in the background, so newly
              added meetings show up without you doing anything. You can also
              hit <strong>Sync Google Calendar</strong> at the top of the
              Calendar page to force an immediate refresh — useful right
              after adding an event on your phone. New events you create from
              the dashboard's "+ New Event" form push to Google Calendar
              automatically, so the two stay in sync both directions.
            </p>
            <h4>General use</h4>
            <ul>
              <li>Events are read directly from Google Calendar and refresh on every visit.</li>
              <li>
                Click any event to see the full details — attendees, location, notes,
                and the meeting link if there is one.
              </li>
              <li>
                Use the <strong>New Event</strong> button to add an appointment. New
                events you create from the dashboard land on your primary
                {" "}<code>yellowroseswag@gmail.com</code> calendar within a few
                seconds.
              </li>
              <li>
                <strong>Remove an event:</strong> Hover over an event card and click the
                small trash-can icon that appears. After confirming, the event moves to
                the Recycle Bin and disappears from this view.
              </li>
            </ul>
          </Section>

          <Section title="5. Contacts">
            <p>
              Contacts is your personal CRM. Each contact card holds a name, company,
              phone, email, and notes.
            </p>
            <ul>
              <li>
                <strong>Add a contact:</strong> Click <strong>Add Contact</strong> and
                fill in the form.
              </li>
              <li>
                <strong>Edit:</strong> Click any contact to open it, then update the
                fields. Changes save automatically.
              </li>
              <li>
                <strong>Search:</strong> Use the search box to find someone by name,
                company, or email.
              </li>
              <li>
                <strong>Remove a contact:</strong> Hover over a contact card and click
                the small trash-can icon in the top-right. After confirming, the contact
                moves to the Recycle Bin.
              </li>
            </ul>
          </Section>

          <Section title="6. Calls">
            <p>
              The Calls page is a log of phone conversations. You can record:
            </p>
            <ul>
              <li>Who you spoke with and when.</li>
              <li>How long the call lasted.</li>
              <li>Notes on what was discussed and any follow-up actions.</li>
            </ul>
            <p>
              Each call can be linked to a contact and to a project, so the history
              stays connected to the right person and the right job.
            </p>
            <p>
              <strong>Remove a call log:</strong> Hover over the row and click the small
              trash-can icon at the right edge. After confirming, the entry moves to the
              Recycle Bin.
            </p>
          </Section>

          <Section title="7. Projects">
            <p>
              Projects keeps your client work organized into <strong>folders</strong> on
              the left and <strong>notes</strong> in the middle. Click a folder to see
              its notes; click a note to open it in the editor. Notes save
              automatically as you type.
            </p>
            <h4>Starting a new project</h4>
            <p>
              Click <strong>New Project</strong> in the top-right of the Folders column.
              The dashboard creates the folder, drops in a starter note, and opens the
              editor on the right — ready for you to type a title and start writing.
              You can also use the <strong>New Note</strong> button in the Notes column
              to add another note to the currently selected folder at any time.
            </p>
            <h4>Removing a note</h4>
            <p>
              Hover over the note in the middle list and click the small trash-can
              icon — or open the note and click the trash-can in the editor's top
              toolbar. After confirming, the note moves to the Recycle Bin.
            </p>
            <h4>Removing a folder</h4>
            <p>
              Hover over the folder in the left sidebar and click the small trash-can
              icon. <strong>Important:</strong> deleting a folder also moves every
              sub-folder and every note inside it to the Recycle Bin. The confirmation
              dialog will remind you of this before anything happens, and everything
              can be restored from the Recycle Bin if you change your mind.
            </p>
          </Section>

          <Section title="8. Builds">
            <p>
              Builds is a private command center for the projects and products
              you're personally building — apps, tools, side experiments, anything
              you want to track from "idea" through "live." It's separate from
              <strong> Projects</strong> (which is for client work) and styled like
              a mission-control telemetry stack so you can see everything at a
              glance.
            </p>
            <h4>What each row shows</h4>
            <ul>
              <li><strong>Name and status dot</strong> — the build's name with a
              pulsing color dot for its current state.</li>
              <li><strong>One-liner</strong> — a short description of what it is.</li>
              <li><strong>Metrics</strong> — commits, hours invested, last activity,
              and a percent-complete bar.</li>
              <li><strong>Sparkline</strong> — a small momentum chart that grows
              automatically each time you save progress.</li>
              <li><strong>Next action</strong> — a gold callout for the very next
              thing to do on this build.</li>
            </ul>
            <h4>Status colors</h4>
            <ul>
              <li><strong>Idea</strong> — slate blue. Captured but not started.</li>
              <li><strong>Building</strong> — gold. Actively in progress.</li>
              <li><strong>Live</strong> — electric blue. Shipped and running.</li>
              <li><strong>Maintaining</strong> — green. Live and stable, low effort.</li>
              <li><strong>Archived</strong> — muted grey. Wound down or paused.</li>
            </ul>
            <h4>Adding and editing</h4>
            <ul>
              <li>Click <strong>+ INIT BUILD</strong> in the top-right to add a new
              build. Fill in name, one-liner, status, % complete, next action,
              live URL (optional), commits, and hours.</li>
              <li>Hover over a row and click the <strong>pencil</strong> icon to
              edit any field.</li>
              <li>Each save adds a new point to the sparkline so you can watch
              momentum build over time.</li>
            </ul>
            <h4>Removing a build</h4>
            <p>
              Hover over a row and click the small <strong>trash-can</strong> icon.
              After confirming, the build moves to the Recycle Bin and can be
              restored later.
            </p>
            <h4>Searching</h4>
            <p>
              Use the search box at the top to filter by name, one-liner, or next
              action — handy once the stack gets long.
            </p>
          </Section>

          <Section title="8.5 Invoice Ticketing">
            <p>
              Invoice Ticketing is where every paid (or about-to-be-paid) job
              lives. Open <strong>Invoice Ticketing</strong> from the sidebar to
              see all invoices with running totals — total invoiced, open jobs,
              outstanding balance, and revenue this month.
            </p>
            <h4>Creating a new invoice</h4>
            <ul>
              <li>
                Click <strong>+ New Invoice</strong>. A new ticket opens with
                today's invoice number previewed in the upper-right corner
                (format: <code>YYMMDDNN</code>, e.g. <code>26051001</code> for
                the first invoice of May 10, 2026). The number locks once you
                save.
              </li>
              <li>
                Pick a customer from your <strong>Contacts</strong> using the
                customer dropdown — name, email, phone, and address auto-fill.
                You can also type a one-off customer manually.
              </li>
              <li>
                Add line items with the <strong>+ Add Item</strong> button.
                Choose a product (T-Shirt Short Sleeve $18, T-Shirt Long
                Sleeve $22, Hoodie $35, Polo $28, Tote $15, Hat $22) and the
                price pre-fills. Pick a size from the grouped
                dropdown (Adult XS–5XL, Child Infant–Youth XL). Type any
                placement notes in the description box (e.g. "Logo on left
                chest").
              </li>
              <li>
                Subtotal, optional <strong>discount %</strong>, 8% tax, total,
                deposit, and balance due all calculate automatically as you
                type. Enter the discount as a percentage (0–100) and the live
                dollar amount being deducted shows next to it. The discount
                appears on the PDF only when greater than zero.
              </li>
              <li>
                Click <strong>Save</strong> to lock the invoice number.
              </li>
            </ul>
            <h4>Sending the invoice</h4>
            <ul>
              <li>
                <strong>PDF</strong> generates a branded Yellow Rose invoice —
                the rose logo prints at the upper-left as the letterhead and
                appears as a faint watermark behind the body.
              </li>
              <li>
                <strong>Receipt</strong> (next to the PDF button) is disabled
                until <strong>Payment status = Paid</strong>. Once flipped to
                Paid the button lights up emerald — clicking it downloads a
                separate <em>paid receipt</em> PDF: green "RECEIPT" header,
                "Amount paid" + "Paid in full $0.00", and a big translucent
                diagonal <strong>PAID</strong> stamp across the page. Saved as{" "}
                <code>&lt;invoice#&gt;-receipt.pdf</code> so it doesn't
                overwrite the invoice.
              </li>
              <li>
                <strong>Print</strong> (next to Receipt, also Paid-only) opens
                the receipt in a new tab and pops the browser's print dialog
                automatically — handy for printing a copy for the customer
                without needing to download first. If your browser blocks the
                pop-up, allow pop-ups for this site or use the Receipt button
                to download then print.
              </li>
              <li>
                <strong>Email</strong> opens a dialog with an AI-friendly
                pre-filled subject and body, and attaches the PDF — sends
                directly through your Gmail.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              The on-screen invoice builder also shows the rose logo as a
              soft background watermark — purely visual, won't affect saving
              or printing.
            </p>
            <h4>Templates</h4>
            <p>
              Repeat orders? Click <strong>Save as template</strong> to store
              the current line items and notes. Next time, pick the template
              from the <em>Load template</em> dropdown to pre-fill a new
              invoice in one click.
            </p>
            <h4>Status &amp; payment</h4>
            <p>
              Each invoice carries a production status (see Production Board
              below) and a payment status. By default the payment status
              auto-derives from the deposit vs. total:{" "}
              <strong>Unpaid</strong> (no deposit),{" "}
              <strong>Deposit</strong> (partial), or <strong>Paid</strong>{" "}
              (deposit ≥ total). You can also <strong>override it manually</strong>
              {" "}from the payment-status dropdown — e.g. mark a job{" "}
              <strong>Paid</strong> the moment a check clears even if you
              haven't entered the full deposit yet, or flag a{" "}
              <strong>Refunded</strong> invoice. Manual choices stick and
              won't be overwritten by the auto-derive.
            </p>
            <h4>Deleting</h4>
            <p>
              The trash-can icon on each row soft-deletes the invoice — it
              moves to the Recycle Bin and can be restored.
            </p>
          </Section>

          <Section title="8.6 Production Board">
            <p>
              The Production Board is a kanban-style view of every active
              invoice, organized by where it is in your shop workflow. Open{" "}
              <strong>Production Board</strong> from the sidebar.
            </p>
            <h4>The six stages</h4>
            <ol>
              <li>
                <strong>Pending</strong> — new ticket, work hasn't started.
              </li>
              <li>
                <strong>Designing</strong> — artwork / mockup in progress.
              </li>
              <li>
                <strong>Printing</strong> — on the press / printer.
              </li>
              <li>
                <strong>Pressing</strong> — heat-press / finishing.
              </li>
              <li>
                <strong>Ready</strong> — packed and waiting for pickup or
                shipping.
              </li>
              <li>
                <strong>Delivered</strong> — handed off to the customer. Done.
              </li>
            </ol>
            <h4>Moving jobs through</h4>
            <p>
              Each card has prev / next arrow buttons that bump the invoice to
              the previous or next stage. Click the card itself to jump
              straight to the invoice and edit details.
            </p>
            <h4>What it gives you</h4>
            <p>
              At a glance you can see how much is in design, how much is on
              the press, and how many orders are ready to go out the door —
              ideal for the morning huddle.
            </p>
          </Section>

          <Section title="8.7 Inventory">
            <p>
              Inventory tracks every blank you keep on the shelf — by product,
              size, and color — and automatically deducts stock the moment you
              save an invoice. Open <strong>Inventory</strong> from the sidebar.
            </p>
            <h4>Adding stock</h4>
            <ul>
              <li>Click <strong>Add stock</strong> in the top-right.</li>
              <li>Pick the product (T-Shirt Short Sleeve, T-Shirt Long Sleeve,
              Hoodie, Polo, Tote, Hat, etc.) and size from the same dropdowns
              used on invoices, then type in the color you keep — anything you
              want, like "Royal Blue" or "Heather Grey."</li>
              <li>Set the quantity on hand and the reorder threshold (the
              dashboard alerts you when stock dips at or below it).</li>
              <li>Optional: unit cost, supplier, SKU, notes, and any
              <strong> custom fields</strong> you want to track (fabric weight,
              vendor SKU, lot number — anything).</li>
            </ul>
            <h4>How invoices auto-deduct</h4>
            <p>
              When you save an invoice, the system looks at each line item's
              product + size and pulls from the matching inventory bucket with
              the <strong>highest stock first</strong>. If one color runs out
              partway through, it automatically spills over to the next-highest
              color. A pop-up shows you the exact <strong>Pull List</strong>
              {" "}(what to grab off the shelf) and a{" "}
              <strong>Need-to-Order</strong> list for anything we couldn't cover.
            </p>
            <p className="text-sm text-muted-foreground">
              <strong>Size matching is forgiving.</strong> Exact-size matches
              are pulled first (T-Shirt L from your T-Shirt L stock). If you
              left the size blank on the invoice, or if you didn't enter a
              size on the inventory item (one-size things like Hats and
              Totes), the matcher still pairs them up so the deduction goes
              through.
            </p>
            <h4>Low-stock alerts</h4>
            <p>
              Anytime an item drops to or below its reorder threshold, the
              dashboard shows an amber alert across the top, and an{" "}
              <strong>Inventory Alert</strong> email is sent to
              yellowroseswag@gmail.com, tyleraisolutions@gmail.com, and
              dlucas1026@gmail.com so the whole team knows to reorder.
            </p>
            <h4>Editing &amp; deleting</h4>
            <p>
              Hover any row, click the pencil to edit the count or any field,
              or the trash icon to send it to the Recycle Bin (it can be
              restored).
            </p>
          </Section>

          <Section title="9. Documents">
            <p>
              Documents is your single home for every file that touches the
              business — contracts, invoices, scans of business cards, screenshots
              of receipts, proposals, anything you'd otherwise lose in a downloads
              folder. Each file is uploaded to private cloud storage, then read by
              the AI to tag it automatically with type (Invoice, Contract, etc.),
              the parties involved, the amount, and the date.
            </p>
            <h4>Uploading</h4>
            <ul>
              <li>Click <strong>Upload document</strong> in the top-right, or drag
              a file onto the dashed drop area at the top of the page.</li>
              <li>A small dialog appears so you can add an optional description and
              attach the file to a contact, build, or project folder.</li>
              <li>PDFs, images (JPEG, PNG), text files, and common Office docs are
              all supported.</li>
            </ul>
            <h4>Searching and filtering</h4>
            <p>
              The search box matches filename, your description, AI summary, tags,
              parties, amount, and the names of attached entities — so "Acme
              invoice 2025" finds the right document even if you titled it
              <code>scan_0042.pdf</code>. The dropdown on the right narrows by
              attachment type (contacts, builds, projects, or unattached).
            </p>
            <h4>Previewing</h4>
            <p>
              Click any card to open a full-size preview. Images render inline,
              PDFs render in a built-in viewer, and other file types offer a
              download button. The AI summary, type, parties, amount, and date
              show beneath the preview.
            </p>
            <h4>Re-running AI analysis</h4>
            <p>
              The sparkle icon on each card re-runs the AI tagger. Use it if you
              uploaded a file before adding context, or if the first pass missed
              something.
            </p>
            <h4>Deleting</h4>
            <p>
              The trash-can icon moves the document to the Recycle Bin. The file
              itself stays in storage until you empty the bin.
            </p>
          </Section>

          <Section title="10. Secretary (AI assistant)">
            <p>
              The Secretary is your private AI assistant for the business. Ask it
              anything about your work — it has context on your contacts, projects, and
              recent activity.
            </p>
            <p>Useful questions to try:</p>
            <ul>
              <li>"What should I focus on today?"</li>
              <li>"Summarize the last week of emails from [client name]."</li>
              <li>"Draft a follow-up note for the [project name] kickoff."</li>
              <li>"Which projects are at risk of slipping?"</li>
            </ul>
            <p>
              Conversations are saved so you can scroll back and pick up where you left
              off.
            </p>
          </Section>

          <Section title="11. Settings">
            <p>
              Settings is where you keep your business profile up to date — name,
              company, email, phone, and address. The AI uses this information when
              drafting messages on your behalf, so keep it accurate.
            </p>
            <p>
              You'll also see the connection status for Gmail and Calendar here. A green
              indicator means everything is talking to Google correctly.
            </p>
            <h4>Default email client</h4>
            <p>
              Under <strong>Email Preferences</strong>, pick which email app you'd like
              the dashboard to hand off to when you click an "Open in…" button. Choices:
            </p>
            <ul>
              <li>
                <strong>System default (Apple Mail, etc)</strong> — opens whatever app
                your computer is set up to handle <code>mailto:</code> links.
              </li>
              <li>
                <strong>Gmail in Browser</strong> — opens a new compose window in
                Gmail web.
              </li>
              <li>
                <strong>Outlook Web</strong> — opens a new compose window in Outlook
                web.
              </li>
            </ul>
            <p>
              You'll see this preference at work in three places: a "Compose in [app]"
              button on the dashboard home, an "Open in [app]" button next to "Send via
              Gmail" in the Inbox reply dialog (handy for big attachments or formatting),
              and on the Contacts page where clicking an email address now opens it in
              your chosen client. The "Send via Gmail" button still uses your connected
              Gmail account directly — this preference doesn't change that.
            </p>
          </Section>

          <Section title="12. Recycle Bin">
            <p>
              Anything you delete from Inbox, Contacts, Calls, Calendar, Projects,
              Builds, Documents, or Invoices isn't gone for good — it goes into the <strong>Recycle Bin</strong>, which
              you'll find near the bottom of the left sidebar. From there you have two
              choices for each item:
            </p>
            <ul>
              <li>
                <strong>Restore</strong> — sends the item back to its original page,
                exactly as it was.
              </li>
              <li>
                <strong>Delete forever</strong> — removes the item from the database
                permanently. This action cannot be undone.
              </li>
            </ul>
            <p>
              The Recycle Bin page also shows a count next to each category and an
              <strong> Empty Recycle Bin</strong> button at the top that permanently
              removes everything inside it in one step. Use that if you want to clear
              out test or demo data quickly.
            </p>
            <h4>What this means in practice</h4>
            <ul>
              <li>
                Day-to-day, the Delete button is safe — you can always change your
                mind.
              </li>
              <li>
                If you're cleaning house and want the data truly gone, delete the items
                first, then visit the Recycle Bin and choose <em>Empty Recycle Bin</em>
                {" "}or <em>Delete forever</em>.
              </li>
              <li>
                Deleting a project folder cascades — the folder and every note inside
                land in the Recycle Bin together, and they restore together too.
              </li>
              <li>
                Emails deleted from the dashboard Inbox only leave the dashboard. The
                original message stays untouched in your Gmail account.
              </li>
            </ul>
          </Section>

          <Section title="12. Tips and best practices">
            <ul>
              <li>
                <strong>Trust but verify the AI.</strong> Always read drafts before
                hitting send. The AI is a fast first draft, not a final word.
              </li>
              <li>
                <strong>Keep contacts tidy.</strong> A clean Contacts list makes the AI
                noticeably better at recognizing who's emailing you.
              </li>
              <li>
                <strong>Use Projects to group work.</strong> Linking calls and contacts
                to a project gives you a complete history of every job.
              </li>
              <li>
                <strong>Bookmark the dashboard.</strong> On Chrome or Safari you can
                "Add to Home Screen" so it opens like an app.
              </li>
            </ul>
          </Section>

          <Section title="13. Troubleshooting">
            <h4>I can't sign in</h4>
            <p>
              Make sure you're using <code>yellowroseswag@gmail.com</code>. The
              dashboard only allows that account. If Google asks you to choose,
              pick the Yellow Rose Swag & Design account.
            </p>
            <h4>The Inbox or Calendar looks empty</h4>
            <p>
              Refresh the page. If it's still empty, open Settings and check that Gmail
              and Calendar both show as connected. If not, click the reconnect prompt.
            </p>
            <h4>"Calendar sync failed"</h4>
            <p>
              This usually means Google has expired the dashboard's calendar
              connection (it can happen after a password change or several months
              of no activity). To fix it, open the Replit workspace, go to
              <strong> Tools → Integrations</strong>, find <strong>Google Calendar</strong>
              {" "}in the list, and click <strong>Reconnect</strong>. Sign in with
              {" "}<code>yellowroseswag@gmail.com</code> and approve calendar access.
              Then return to the Calendar page and click <strong>Sync Google Calendar</strong> —
              events should populate immediately, and the 10-minute auto-sync
              picks back up automatically.
            </p>
            <h4>An AI draft is taking too long</h4>
            <p>
              Drafts usually appear within 5–10 seconds. If it's been longer, close the
              dialog and click Reply again. You can always type the message yourself
              while you wait.
            </p>
            <h4>Something else is broken</h4>
            <p>
              Take a screenshot, note the time, and send it over. Most issues can be
              fixed quickly once we know what you saw.
            </p>
          </Section>

          <Section title="14. Privacy and security">
            <ul>
              <li>
                Only your Google account can sign in. Anyone else who visits the URL
                gets an "Access Denied" page.
              </li>
              <li>
                Your data lives in your private database. Email drafts are generated by
                an AI service and the message text is sent to that service to produce
                the draft. Nothing is shared with third parties beyond what's needed to
                make the feature work.
              </li>
              <li>
                Gmail sending uses your real Google account, so sent messages appear in
                your Gmail "Sent" folder as normal.
              </li>
            </ul>
          </Section>

          <Section title="15. Future upgrades (optional)">
            <ul>
              <li>
                <strong>Full inbox reading inside the dashboard.</strong> Today the
                dashboard sends mail but does not pull incoming messages from Gmail
                directly. Enabling that requires a one-time Google API setup. Just say
                the word and we can plan it.
              </li>
              <li>
                <strong>Phone/SMS integration.</strong> Calls are tracked manually
                today. A phone provider could be wired in later if you want automated
                call logs and texting.
              </li>
              <li>
                <strong>Document storage.</strong> Contracts, invoices, and signed
                agreements could be attached to projects and contacts.
              </li>
            </ul>
          </Section>

          <Separator className="my-6" />

          <div className="text-center text-sm text-foreground/80">
            <p>
              Yellow Rose Swag & Design, LLC · Elgin, SC ·
              {" "}<span className="whitespace-nowrap">yellowroseswag@gmail.com</span> ·
              {" "}<span className="whitespace-nowrap">318-829-7479</span>
            </p>
            <p className="mt-1">
              © {new Date().getFullYear()} Yellow Rose Swag & Design, LLC. All rights reserved.
            </p>
            <p className="mt-1">
              Guide generated {today}.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="guide-section mb-6">
      <h2 className="text-xl font-semibold mt-6 mb-3 print:text-base print:mt-4">
        {title}
      </h2>
      <div className="text-base leading-relaxed space-y-2 text-foreground">{children}</div>
    </section>
  );
}
