# Problem Statement

## Executive Summary

A local print shop owner receives 50–100 print requests per day, almost all of them over WhatsApp. Each request requires the owner to download the file, ask the customer what settings they want, print it manually, tell them the price, take cash, and then forget to delete the file. This consumes 4–6 hours of the owner's day. The owner is a human API between a phone and a printer.

**QPrint Zero** replaces this with a QR code. The customer scans, uploads from their phone, adjusts the document, sees the price, and taps "Confirm & Print." The paper comes out. The receipt prints alongside it. The owner sees revenue on a web dashboard. The document is never stored.

## The Problem

### Pain Point 1 — Time

Every print request requires 5 manual actions from the owner:

1. Receive file (usually over WhatsApp)
2. Download file
3. Ask "color or black and white? how many copies? A4 or A3?"
4. Print manually
5. Calculate and collect payment

At 50 jobs/day, this is **4–6 hours of pure manual labor** that produces nothing new. The owner cannot serve another customer while serving this one.

### Pain Point 2 — Privacy

Documents are stored indefinitely:
- In WhatsApp (on the owner's phone)
- In the Downloads folder (on the shop PC)
- In the printer spooler's history

Identity cards, bank statements, medical records, legal documents — all sitting on a shop PC with no deletion policy. This is a real data protection liability under India's DPDPA and comparable laws elsewhere.

### Pain Point 3 — Errors

Because the customer cannot see what they are getting until it prints, miscommunication is common:
- Printed in color when customer wanted B&W (or vice versa)
- Wrong number of copies
- Wrong paper size
- Crooked photocopies from a photographed document

Each mistake is a reprint, which is a cost to the owner and a delay for the customer.

### Pain Point 4 — Invisibility

The owner has no real-time visibility into their own business:
- How many jobs were printed today? (Unknown until end of day)
- What was today's revenue? (Counted from memory or a ledger)
- Which jobs failed? (Never tracked)
- Which printer is malfunctioning? (Owner notices when paper jams)

Without data, the owner cannot make decisions about pricing, staffing, or equipment.

## The Cost

| Pain | Measurable Cost |
|---|---|
| Manual intake | 4–6 hours/day of owner time |
| Privacy liability | Potential DPDPA violation per stored document |
| Reprints from errors | 5–10% of jobs reprinted, wasting paper and toner |
| Business invisibility | No data to optimize pricing or staffing |

## The Opportunity

Every customer already has a smartphone. Every shop already has a PC and a printer. The missing piece is **software that connects them** — without new hardware, without customer accounts, without a kiosk installation.

## The Solution

**QPrint Zero** is a zero-retention print relay:

1. **Customer side (mobile PWA):** Customer scans QR code → uploads file → auto-detects document corners → adjusts if needed → selects format → sees price → confirms.

2. **Owner side (local print agent):** Receives job silently over a persistent WebSocket connection → prints document → prints receipt with amount due → reports completion.

3. **Owner portal (web dashboard):** Revenue, job count, printer status, job history. Login via email magic link. No password management.

**What is stored:** Transaction metadata only (pages, amount, timestamp, status).

**What is NOT stored:** Document content. Files are deleted after printing (or expire via TTL in v1).

**What is NOT required:** Customer accounts, customer phone numbers, customer emails, new hardware, kiosk installation, payment gateway (v1 is cash-only).

## Success Criteria

The MVP is validated if, over a one-week pilot with one shop:

| Metric | Target |
|---|---|
| Print success rate | ≥ 95% |
| Average system time (excluding human confirmation) | ≤ 6 seconds |
| Average end-to-end time (including human confirmation) | ≤ 15 seconds |
| Cross-shop data isolation (tested with 2 accounts) | 100% |
| Owner dashboard load time | ≤ 2 seconds |
| Duplicate prints from races | 0 |
| Owner time saved per day | ≥ 3 hours |

## Out of Scope for v1

- Payment gateway integration (cash only)
- Multi-shop support per owner
- Staff accounts
- Document deletion automation (v1.1)
- Malware scanning (v1.1)
- Android/iOS native apps (PWA only)
- Kiosk hardware

These are explicitly deferred. The MVP proves the core workflow first.