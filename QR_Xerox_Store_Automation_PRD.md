# Product Requirements Document (PRD)

## QR-Based Xerox Store Order Management Platform

**Document status:** Product definition -- MVP\
**Version:** 1.0\
**Date:** 17 December 2026\
**Working product name:** QR Xerox (name can be changed)\
**Product type:** Multi-store, QR-based document submission and
print-order management web application\
**Initial market:** Independent xerox / photocopy / print shops,
including shops near colleges, universities, offices, hostels, and
commercial areas.

------------------------------------------------------------------------

## 1. Executive Summary

QR Xerox is a simple web platform that lets a customer submit documents
to a specific xerox shop by scanning a QR code displayed at that shop.

Each participating store creates an account, configures its store
profile, and generates a unique QR code. The store prints and displays
this QR code at its counter or entrance.

A customer scans the QR code and lands on that store's dedicated upload
page. The customer enters their name and phone number, uploads one or
more PDF or image files, optionally provides printing instructions, and
submits the request. The submitted order is routed automatically to the
store associated with the scanned QR code.

The store operator receives the order in the store dashboard, reviews
the customer details and files, downloads or opens the documents, and
prints them using the shop's existing printer workflow. The operator can
update the order status, for example from New to Printing to Completed.

### 1.1 Product principle

**Scan → Enter details → Upload → Submit → Store receives → Download /
Print → Complete.**

The product must prioritise speed and simplicity over a complicated
e-commerce experience.

### 1.2 Explicit MVP exclusions

The MVP does not include: - Online payment or payment gateway
integration. - Customer accounts, customer passwords, or customer
login. - Shopping carts or product catalogues. - Delivery or courier
fulfilment. - Automatic printer discovery or silent printing. -
Subscription billing or platform commissions. - Public marketplace or
nearby-store discovery. - Native Android or iOS applications. - Complex
AI document recognition or automatic colour-page detection.

Payment is intentionally out of scope for the initial release. Customers
submit documents and settle printing charges directly with the store
under the store's existing process.

------------------------------------------------------------------------

## 2. Problem Statement

Customers often need to send PDFs, assignments, notes, resumes, forms,
images, or other documents to a nearby xerox shop. The current process
commonly involves: - Waiting at the counter to share files. - Finding a
cable, Bluetooth, email, messaging app, or USB drive. - Sending files to
the wrong contact or shop. - Re-explaining print requirements. - Shop
operators manually collecting files from different channels. - Losing
track of which customer submitted which documents. - Confusion when
several customers submit documents at the same time.

QR Xerox gives each store a single, persistent QR entry point and gives
the operator one organised dashboard for incoming document requests.

------------------------------------------------------------------------

## 3. Goals and Success Metrics

### 3.1 Product goals

1.  Make document submission possible in under one minute for a typical
    customer.
2.  Route every submission to the correct store using its unique QR
    code.
3.  Give store owners a simple way to receive and manage incoming jobs.
4.  Allow operators to download individual files or all files in an
    order.
5.  Reduce file-sharing friction and confusion at the counter.
6.  Support multiple independent stores securely on one platform.
7.  Work well on common Android phones and desktop browsers without
    requiring an app installation.

### 3.2 MVP success metrics

Measure these during the pilot: - Number of stores successfully
onboarded. - Percentage of onboarded stores that generate and display a
QR code. - Number of customer submissions per store per day. -
Percentage of submitted orders successfully visible to the correct
store. - Median time from customer submission to dashboard visibility. -
Median time for a customer to complete a submission. - File upload
success rate. - Percentage of orders moved to Completed. - Number of
duplicate, misrouted, or inaccessible orders. - Store-owner feedback and
repeat usage.

### 3.3 Initial pilot targets

These are proposed targets, not guaranteed outcomes: - 3--5 pilot
stores. - At least 95% successful customer submissions under normal
network conditions. - New orders appear on an active store dashboard
within a few seconds in normal conditions. - No cross-store document
access. - A typical customer can submit a single document without
assistance.

------------------------------------------------------------------------

## 4. Users and Roles

### 4.1 Store owner

The store owner: - Registers and signs in using Clerk. - Creates and
manages the store profile. - Generates and downloads the store QR
code. - Views all orders belonging to their store. - Invites or manages
staff if staff management is enabled. - Can update order statuses. - Can
manage basic store availability and settings.

### 4.2 Store operator / staff member

A store operator: - Signs in using an authorised account. - Views orders
for the store they belong to. - Opens order details. - Downloads or
previews submitted files. - Prints using the shop's existing computer
and printer. - Updates order status if permitted.

MVP role permissions: - **Owner:** full access to the store dashboard
and settings. - **Operator:** view orders, access order files, and
update order statuses. - Staff invitations may be deferred if the pilot
only needs one owner account, but the data model should support multiple
store members.

### 4.3 Customer

A customer: - Does not need to create an account. - Scans a store's QR
code. - Enters their name and phone number. - Uploads supported files. -
Optionally adds printing instructions. - Submits the request. - Sees a
confirmation and order reference.

The customer does not receive access to the store dashboard or other
customers' submissions.

### 4.4 Platform administrator

A platform administrator: - Can view and manage registered stores. - Can
suspend or reactivate a store. - Can investigate abuse or support
issues. - Can view platform-level operational metrics. - Must not
casually access customer documents; document access should be
restricted, justified, and audited.

A basic admin interface may be included if needed for the pilot. It is
not required for the core customer-to-store workflow.

------------------------------------------------------------------------

## 5. Scope

### 5.1 MVP -- Must Have

**Store** - Clerk-based store owner authentication. - Store profile
creation and editing. - Unique store slug or public identifier. - Unique
persistent QR code. - QR code download as PNG and/or printable PDF. -
Store dashboard. - Order list and order detail view. - Search and status
filters. - Private document storage. - Download individual files. -
Download all files belonging to an order. - PDF/image preview where
browser support allows. - Manual print action through the browser or
downloaded file. - Order status management. - Realtime or near-realtime
incoming-order updates.

**Customer** - QR destination opens the correct store page. - Store name
is clearly visible. - Name field. - Phone number field. - Upload
multiple files. - Supported file validation. - Upload progress and error
handling. - Optional instructions field. - Submit action. - Confirmation
page with order reference.

**Platform** - Multi-store data model. - Store-level authorisation. -
Secure upload endpoint. - Private Supabase Storage bucket. - Supabase
PostgreSQL database. - Retention and deletion process for uploaded
files. - Basic logging and error monitoring.

### 5.2 Should Have -- MVP if time permits

-   Store open / closed / not accepting orders setting.
-   Optional customer print preferences: black & white, colour, copies,
    single/double-sided.
-   Store staff accounts.
-   Printable QR poster with store name and simple scan instructions.
-   Order event history.
-   Store notification sound or browser notification for new orders.
-   Basic daily order count.

### 5.3 Later Releases

-   Online payment.
-   WhatsApp/SMS notifications to customers.
-   Customer order tracking through a secure reference and phone
    verification.
-   Automatic PDF page count.
-   Per-file and per-page print settings.
-   Page-range selection.
-   Paper size and orientation options.
-   Price estimation and store-specific pricing.
-   Store subscriptions.
-   Multi-branch management.
-   Local printer agent and automated print dispatch.
-   Inventory management for paper and toner.
-   College/office bulk accounts.
-   Delivery or pickup scheduling.
-   Customer order history and reordering.

------------------------------------------------------------------------

## 6. Core User Journeys

### 6.1 Store onboarding journey

1.  Owner opens the platform website.
2.  Owner selects Sign Up.
3.  Clerk handles account registration and verification.
4.  After successful authentication, the owner is redirected to store
    setup.
5.  Owner enters:
    -   Store name (required).
    -   Store contact phone (required).
    -   Address (required).
    -   Optional logo.
    -   Optional opening hours.
6.  The backend creates a store record and associates it with the
    authenticated Clerk user.
7.  The system generates or assigns a unique, non-guessable public QR
    identifier or stable store slug.
8.  The owner opens QR Management.
9.  The owner previews the QR and downloads it as an image or printable
    poster.
10. The owner places the QR code at the shop.

Acceptance criteria: - A user cannot create a store owned by another
user. - A store has one canonical public QR destination. - Updating the
store name or address does not invalidate the QR destination. -
Regenerating a QR, if supported, must be an explicit action and must
warn that old printed codes may stop working. Prefer not to support
regeneration in the MVP. - Store setup cannot be completed without
required fields.

### 6.2 Customer submission journey

1.  Customer scans the QR displayed at a store.
2.  The browser opens the store-specific public URL, for example
    `/s/lakshmi-xerox`.
3.  The page fetches and displays the public store name and
    availability.
4.  Customer enters their name.
5.  Customer enters their phone number.
6.  Customer selects one or more files.
7.  The frontend validates file type and size before upload.
8.  Customer optionally adds instructions.
9.  Customer reviews the selected files and submits.
10. The server validates the store, request, files, and limits.
11. Files are uploaded to the private storage bucket.
12. The server creates the order and file metadata linked to the correct
    `store_id`.
13. The order is made visible to the authorised store dashboard.
14. Customer sees a confirmation with the order reference and store
    name.

Acceptance criteria: - The store ID must be resolved from the QR route
on the server; never accept an arbitrary store ID supplied by the
browser as the authority. - A customer cannot submit an order to a
different store by editing a client-side field. - A failed upload must
not create a misleading successful order. - A submission must not be
duplicated by accidental double-clicks or retry behaviour. - The
customer must see a clear success or failure message. - The customer
must not see private file URLs.

### 6.3 Store order processing journey

1.  Operator signs in.
2.  Operator opens the Orders page.
3.  New orders appear at the top of the list.
4.  A visual indicator and optional sound indicate a new submission.
5.  Operator opens an order.
6.  Operator sees:
    -   Order reference.
    -   Customer name.
    -   Customer phone number.
    -   Submission time.
    -   File names, types, and sizes.
    -   Optional customer instructions.
    -   Any selected print preferences.
7.  Operator previews or downloads files.
8.  Operator prints using the existing computer/printer workflow.
9.  Operator changes status to Printing, if used.
10. Operator changes status to Completed after the job is finished.

Acceptance criteria: - Only members of the relevant store can view its
orders. - A store operator cannot view another store's orders by
changing a URL or request parameter. - Download links are short-lived
and generated only after authorisation. - Status changes are recorded
with actor and timestamp. - Concurrent updates should not silently
overwrite a newer status.

### 6.4 Order status model

MVP statuses: - `NEW` - `PRINTING` - `COMPLETED` - `CANCELLED`

Optional later status: - `ON_HOLD`

Suggested transitions: - NEW → PRINTING - NEW → COMPLETED (allow direct
completion for very small jobs) - NEW → CANCELLED - PRINTING →
COMPLETED - PRINTING → CANCELLED

The UI should display readable labels, not raw enum values.

### 6.5 Customer confirmation

After successful submission, display: - "Your documents were sent
successfully." - Store name. - Order reference. - Customer name. -
Submitted file names. - A note such as "Please collect your prints from
the store counter. Payment and printing charges are handled directly by
the store."

Do not imply that the order is already printed or accepted by the
operator.

------------------------------------------------------------------------

## 7. Functional Requirements

Priority definitions: - **P0:** Required for MVP launch. - **P1:**
Important; include if feasible. - **P2:** Later enhancement.

### 7.1 Authentication and account management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  AUTH-01                 Store owners must be    P0
                          able to sign up and     
                          sign in using Clerk.    

  AUTH-02                 Unauthenticated users   P0
                          must not access store   
                          dashboard routes.       

  AUTH-03                 The application must    P0
                          associate a Clerk user  
                          ID with a store         
                          membership record.      

  AUTH-04                 Store owners must be    P0
                          able to sign out.       

  AUTH-05                 The system should       P1
                          support multiple        
                          members per store in    
                          its data model.         

  AUTH-06                 Role-based permissions  P1
                          should distinguish      
                          owner and operator.     
  -----------------------------------------------------------------------

Customer authentication is not part of the MVP.

### 7.2 Store profile

  ID         Requirement                                         Priority
  ---------- --------------------------------------------------- ----------
  STORE-01   Owner can create a store profile.                   P0
  STORE-02   Store name, phone, and address are required.        P0
  STORE-03   Owner can edit store details.                       P0
  STORE-04   Store has a unique public slug or identifier.       P0
  STORE-05   Store can be marked active, paused, or suspended.   P1
  STORE-06   Store can optionally configure opening hours.       P2

### 7.3 QR management

  ID      Requirement                                              Priority
  ------- -------------------------------------------------------- ----------
  QR-01   Every active store has a unique QR destination.          P0
  QR-02   QR resolves to the correct store's public upload page.   P0
  QR-03   Owner can preview the QR in the dashboard.               P0
  QR-04   Owner can download the QR as PNG.                        P0
  QR-05   Owner can download a printable poster.                   P1
  QR-06   Store profile edits do not change the QR destination.    P0
  QR-07   Public QR pages must not reveal internal database IDs.   P0

Example route: `https://example.com/s/lakshmi-xerox`

Use a stable slug or opaque public identifier. Do not expose sequential
database IDs.

### 7.4 Customer upload

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  UP-01                   Public store page       P0
                          displays the correct    
                          store name.             

  UP-02                   Customer must enter a   P0
                          name.                   

  UP-03                   Customer must enter a   P0
                          valid phone number.     

  UP-04                   Customer can upload     P0
                          multiple files in one   
                          submission.             

  UP-05                   PDF, JPG, JPEG, and PNG P0
                          are supported.          

  UP-06                   Unsupported file types  P0
                          are rejected with a     
                          clear message.          

  UP-07                   File size and total     P0
                          request limits are      
                          enforced on the server. 

  UP-08                   Upload progress is      P0
                          displayed.              

  UP-09                   Customer can remove a   P0
                          selected file before    
                          submitting.             

  UP-10                   Customer can add        P1
                          optional instructions.  

  UP-11                   Customer can select     P1
                          optional print          
                          preferences.            

  UP-12                   The system prevents     P0
                          accidental duplicate    
                          submissions.            

  UP-13                   The customer sees a     P0
                          confirmation after      
                          successful submission.  
  -----------------------------------------------------------------------

Suggested initial limits, configurable by the platform: - Maximum 10
files per order. - Maximum 20 MB per file. - Maximum 50 MB total per
order.

These are initial product defaults and should be adjusted after testing
with real shop networks and document sizes.

Phone number validation should accept Indian mobile numbers in an
appropriate format while storing a normalised representation. Do not
treat client-side validation as a security control.

### 7.5 Optional print preferences

Keep these optional in the MVP so the upload flow remains short.

  Preference     MVP behaviour
  -------------- ---------------------------------------------
  Print mode     B&W / Colour / Not specified
  Copies         Positive integer; default 1
  Sides          Single-sided / Double-sided / Not specified
  Instructions   Free text with a sensible character limit

Do not calculate a final price in the MVP. These preferences are
instructions for the store operator, not a pricing contract.

### 7.6 Order management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  ORD-01                  Server creates an order P0
                          after validated file    
                          upload.                 

  ORD-02                  Every order belongs to  P0
                          exactly one store.      

  ORD-03                  Every order has a       P0
                          unique human-readable   
                          reference.              

  ORD-04                  Store dashboard lists   P0
                          only that store's       
                          orders.                 

  ORD-05                  Orders are sorted       P0
                          newest first by         
                          default.                

  ORD-06                  Operator can open order P0
                          details.                

  ORD-07                  Operator can download   P0
                          an individual file.     

  ORD-08                  Operator can download   P0
                          all order files.        

  ORD-09                  Operator can preview    P0
                          supported PDFs and      
                          images.                 

  ORD-10                  Operator can update     P0
                          order status.           

  ORD-11                  System records status   P0
                          history.                

  ORD-12                  Operator can search by  P1
                          order reference,        
                          customer name, or       
                          phone.                  

  ORD-13                  Operator can filter by  P1
                          status and date.        

  ORD-14                  Operator can see file   P0
                          size and file type.     
  -----------------------------------------------------------------------

"Download all" may generate a ZIP file server-side or provide a safe
sequence of authorised downloads. Avoid exposing a permanent public
storage URL.

### 7.7 Realtime updates

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  RT-01                   Active store dashboard  P0
                          receives new-order      
                          updates without manual  
                          refresh.                

  RT-02                   Dashboard shows a       P0
                          visible new-order       
                          indicator.              

  RT-03                   Dashboard reconnects or P0
                          refreshes data after a  
                          connection              
                          interruption.           

  RT-04                   Realtime subscriptions  P0
                          are scoped to the       
                          authorised store.       

  RT-05                   Optional sound          P1
                          notification can be     
                          enabled by the          
                          operator.               
  -----------------------------------------------------------------------

Realtime is a convenience, not the source of truth. The database remains
authoritative. On reconnect, the dashboard must refetch orders.

------------------------------------------------------------------------

## 8. User Interface and Page Requirements

### 8.1 Public customer pages

#### Page: `/s/[slug]`

Purpose: store-specific upload form.

Sections: 1. Store identity: - Store name. - Optional logo. - Address or
short location. - Availability message if paused. 2. Customer details: -
Name. - Phone number. 3. File upload: - Drag-and-drop on desktop. - File
picker on mobile. - Selected file list. - File type and size. -
Remove-file action. - Upload progress. 4. Optional instructions: - Text
area. - Optional print preferences. 5. Consent and notice: - Explain
that documents are shared with the named store for fulfilment. - Explain
the document retention policy in plain language. 6. Submit button.

Mobile-first design requirements: - Large touch targets. - No horizontal
scrolling. - Upload button easy to reach. - Clear progress and error
states. - Avoid forcing the customer to create an account. - Keep the
form short.

#### Page: `/s/[slug]/success`

Purpose: confirm successful submission.

Display: - Success message. - Store name. - Order reference. - File
list. - Submission time. - Collection instruction. - Reminder that
payment is handled directly at the store.

Do not expose file download links to the customer after submission
unless a future requirement explicitly adds this.

### 8.2 Store dashboard pages

Suggested routes: - `/dashboard` - `/dashboard/orders` -
`/dashboard/orders/[orderId]` - `/dashboard/qr` -
`/dashboard/store-profile` - `/dashboard/settings` - `/dashboard/team`
(P1)

#### Dashboard overview

Display: - New orders count. - Printing count. - Completed count. -
Today's total orders. - Recent orders. - Store availability. - QR
shortcut.

Avoid revenue metrics in the MVP because the platform does not process
payments and may not know the actual amount collected.

#### Orders list

Each row/card: - Order reference. - Customer name. - Phone number. -
Number of files. - Submission time. - Status. - View action.

Controls: - Search. - Status filter. - Date filter (P1). -
Refresh/reconnect indicator. - New-order visual notification.

#### Order detail

Display: - Order reference and status. - Customer name and phone
number. - Submission timestamp. - Files with name, format, size, and
preview. - Optional print preferences. - Customer instructions. -
Download file action. - Download all action. - Print/open action. -
Status update control. - Status history.

The "Print" action should open a browser print flow or the document in a
printable view. The system must not claim to silently control the shop's
physical printer.

#### QR management

Display: - QR preview. - Store name. - Public URL. - Download PNG. -
Download poster PDF (P1). - Short instruction: "Print this QR and place
it at your counter."

### 8.3 Platform administrator pages

For the MVP, an admin can be managed through a restricted internal
process if a full admin interface is not justified.

If built: - Store list. - Store status. - Store owner reference. -
Created date. - Suspend/reactivate action. - Basic support lookup by
order reference.

Admin access must be separate from ordinary store-owner permissions and
logged.

------------------------------------------------------------------------

## 9. Technical Architecture

### 9.1 Technology stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Web application                     Next.js (App Router)

  Language                            TypeScript

  Styling                             Tailwind CSS

  UI components                       shadcn/ui

  Authentication                      Clerk

  Database                            Supabase PostgreSQL

  File storage                        Supabase Storage

  Realtime                            Supabase Realtime

  Validation                          Zod

  Forms                               React Hook Form

  PDF preview                         PDF.js or browser-supported PDF
                                      viewer

  QR generation                       QR code library

  Hosting                             Vercel or equivalent

  Background cleanup                  Scheduled server task / Supabase
                                      scheduled function

  Monitoring                          Application error monitoring and
                                      structured server logs
  -----------------------------------------------------------------------

### 9.2 Architecture principles

-   Start with one modular Next.js application.
-   Do not introduce microservices for the MVP.
-   Do not add Redis unless a measured need appears.
-   Keep all privileged database and storage operations on the server.
-   Use Supabase PostgreSQL as the source of truth.
-   Use Supabase Realtime for dashboard updates.
-   Use Clerk for identity and session management.
-   Treat each store as a tenant.
-   Keep storage private.
-   Keep file processing and cleanup separate from customer-facing UI
    code.

### 9.3 Clerk and Supabase integration

Clerk authenticates store owners and staff. Supabase stores application
records.

Important implementation rule: Clerk user IDs do not automatically equal
Supabase Auth user IDs. Do not write RLS policies assuming `auth.uid()`
represents a Clerk user unless Supabase JWT integration has been
explicitly configured and tested.

Recommended MVP approach: 1. Authenticate the request with Clerk on the
Next.js server. 2. Resolve the user's store membership from the
database. 3. Authorise the requested action against that membership. 4.
Perform privileged database/storage operations server-side. 5. Never
send the Supabase service-role key to the browser.

If Supabase JWT integration is configured later, enforce equivalent
tenant-scoped RLS policies and test them independently.

### 9.4 Suggested application structure

``` text
src/
  app/
    (public)/
      s/
        [slug]/
          page.tsx
          success/
            page.tsx

    (auth)/
      sign-in/
      sign-up/

    (dashboard)/
      dashboard/
        page.tsx
        orders/
          page.tsx
          [orderId]/
            page.tsx
        qr/
          page.tsx
        store-profile/
          page.tsx
        settings/
          page.tsx
        team/
          page.tsx

    api/
      public/
        stores/
          [slug]/
        orders/
          route.ts
        uploads/
          route.ts
      dashboard/
        orders/
          route.ts
          [orderId]/
            route.ts
            status/
              route.ts
            files/
              [fileId]/
                download/
                  route.ts
            download-all/
              route.ts

  components/
    customer/
    dashboard/
    orders/
    upload/
    qr/

  lib/
    clerk/
    supabase/
    auth/
    permissions/
    storage/
    validation/
    orders/
    qr/

  types/
  config/
```

This is a suggested organisation. Keep route handlers and server actions
consistent rather than implementing the same operation twice.

------------------------------------------------------------------------

## 10. Database Requirements

Use UUID primary keys for internal entities. Use a separate
human-readable order reference for customers and operators.

### 10.1 `stores`

  Column                Type          Notes
  --------------------- ------------- -----------------------------------
  id                    uuid          Primary key
  name                  text          Required
  slug                  text          Unique public route
  public_code           text          Optional opaque public identifier
  owner_clerk_user_id   text          Clerk user ID
  phone                 text          Required
  address               text          Required
  logo_storage_path     text          Optional
  status                text/enum     active, paused, suspended
  created_at            timestamptz   Creation time
  updated_at            timestamptz   Last update

### 10.2 `store_members`

  Column          Type          Notes
  --------------- ------------- ---------------------------
  id              uuid          Primary key
  store_id        uuid          FK to stores
  clerk_user_id   text          Clerk identity
  role            text/enum     owner, operator
  status          text/enum     active, invited, disabled
  created_at      timestamptz   Creation time

Constraints: - Unique `(store_id, clerk_user_id)`. - A user can belong
to more than one store if the product later supports it. - Owner
membership must be created safely with store onboarding.

### 10.3 `customers`

  Column             Type          Notes
  ------------------ ------------- ------------------------
  id                 uuid          Primary key
  name               text          Customer-provided name
  phone_normalized   text          Normalised phone
  created_at         timestamptz   Creation time

For the MVP, customer identity can be stored on the order itself instead
of building a persistent customer directory. If a customer table is
used, avoid unnecessary collection or retention of customer information.

### 10.4 `orders`

  Column           Type                   Notes
  ---------------- ---------------------- -------------------------------------
  id               uuid                   Primary key
  order_number     text                   Unique human-readable reference
  store_id         uuid                   FK to stores
  customer_id      uuid nullable          Optional
  customer_name    text                   Snapshot at submission
  customer_phone   text                   Snapshot at submission
  instructions     text nullable          Optional
  status           text/enum              NEW, PRINTING, COMPLETED, CANCELLED
  submitted_at     timestamptz            Submission time
  completed_at     timestamptz nullable   Completion time
  created_at       timestamptz            Creation time
  updated_at       timestamptz            Last update

Recommended constraints and indexes: - Unique `order_number`. - Index
`(store_id, submitted_at DESC)`. - Index
`(store_id, status, submitted_at DESC)`. - Index on normalised phone
only if search requirements justify it.

### 10.5 `order_files`

  Column              Type                   Notes
  ------------------- ---------------------- ----------------------------------------------
  id                  uuid                   Primary key
  order_id            uuid                   FK to orders
  store_id            uuid                   Denormalised tenant key for secure filtering
  original_filename   text                   Sanitised display name
  storage_path        text                   Private bucket path
  mime_type           text                   Validated type
  file_size_bytes     bigint                 Size
  page_count          integer nullable       Future PDF analysis
  created_at          timestamptz            Upload time
  expires_at          timestamptz            Retention expiry
  deleted_at          timestamptz nullable   Logical deletion marker

### 10.6 `order_preferences`

This can be a separate table or JSON column in the MVP.

Possible fields: - `order_id` - `print_mode`: `bw`, `colour`,
`unspecified` - `copies` - `sides`: `single`, `double`, `unspecified` -
`created_at`

Do not build a full pricing schema until pricing is in scope.

### 10.7 `order_events`

  Column                Type            Notes
  --------------------- --------------- ---------------------------------
  id                    uuid            Primary key
  order_id              uuid            FK to orders
  store_id              uuid            Tenant key
  old_status            text nullable   Previous status
  new_status            text            New status
  actor_clerk_user_id   text nullable   Staff actor
  event_type            text            status_changed, submitted, etc.
  created_at            timestamptz     Event timestamp

Customer submission events can have a null staff actor and a suitable
event type.

### 10.8 Storage layout

Use a private bucket, for example `customer-documents`.

Suggested object path:

``` text
{store_id}/{order_id}/{random_file_id}_{safe_filename}
```

Do not use the original filename as the only storage identifier.
Generate random object names to prevent collisions and path
manipulation.

### 10.9 Data lifecycle

Suggested initial retention policy: - Keep files while an order is
active. - Keep completed-order files for a configurable short period,
proposed initially as 72 hours after completion. - Delete expired
objects from storage using a scheduled cleanup process. - Retain minimal
order metadata only as long as operationally and legally justified. -
Provide a clear retention notice to customers before submission.

The 72-hour period is a proposed default to validate with pilot stores,
not a legal requirement. The platform must define what happens to
cancelled and abandoned uploads as well.

------------------------------------------------------------------------

## 11. API and Server Operation Requirements

Exact route names may change during implementation, but the
responsibilities must remain clear.

### 11.1 Public store lookup

`GET /api/public/stores/[slug]`

Returns only public store information: - Store name. - Slug. - Logo URL
if intended to be public. - Public address or location text. - Store
availability.

Must not return: - Owner Clerk ID. - Internal database configuration. -
Staff information. - Private storage paths. - Internal notes.

### 11.2 Create order

`POST /api/public/orders`

Input: - Store slug or public identifier. - Customer name. - Customer
phone. - Optional instructions. - Optional print preferences. - Uploaded
file references or multipart upload data. - Idempotency key.

Server responsibilities: 1. Validate request schema. 2. Resolve the
store from the public slug. 3. Confirm the store is active and accepting
orders. 4. Validate name and phone. 5. Validate file types, sizes, and
total limits. 6. Upload to private storage using server-controlled paths
or tightly scoped upload permissions. 7. Create order and file metadata
transactionally where possible. 8. Clean up partially uploaded files if
order creation fails. 9. Return order reference and submission
confirmation.

### 11.3 List store orders

`GET /api/dashboard/orders`

Requires Clerk authentication and store membership.

Supports: - Status filter. - Date filter. - Search. - Pagination.

The server must derive the store membership from the authenticated user.
It must not trust a client-supplied `store_id` as proof of access.

### 11.4 Get order details

`GET /api/dashboard/orders/[orderId]`

Requires membership in the order's store.

Returns order metadata and file metadata, not permanent public download
URLs.

### 11.5 Download file

`GET /api/dashboard/orders/[orderId]/files/[fileId]/download`

Server: 1. Authenticates operator. 2. Confirms store membership. 3.
Confirms file belongs to the requested order. 4. Generates a short-lived
signed URL or streams the file. 5. Logs access where appropriate.

### 11.6 Download all files

`GET /api/dashboard/orders/[orderId]/download-all`

Requires the same authorisation as individual downloads.

If ZIP generation is used: - Enforce a total archive size limit. - Use
safe archive entry names. - Avoid path traversal. - Clean temporary
archives. - Do not expose the archive publicly.

### 11.7 Update order status

`PATCH /api/dashboard/orders/[orderId]/status`

Input: - New status. - Optional reason for cancellation.

Server: - Authenticates user. - Checks store membership and role. -
Validates allowed state transition. - Updates status. - Writes an order
event. - Returns the updated order.

### 11.8 Idempotency and retries

Customer upload requests can be retried because of weak mobile networks.
Use an idempotency key or equivalent submission token to avoid duplicate
orders. The server must return the original result for a repeated valid
submission rather than create duplicate orders.

------------------------------------------------------------------------

## 12. File Upload and Printing Behaviour

### 12.1 Supported file types

MVP: - PDF - JPG - JPEG - PNG

Future formats should be added only after validation and testing.

### 12.2 File validation

Perform both client-side and server-side checks: - File extension. -
MIME type. - File signature / magic bytes where feasible. - Individual
file size. - Total order size. - Number of files. - Empty files. -
Malformed or corrupt documents.

Do not rely only on the browser-provided MIME type.

### 12.3 PDF and image preview

-   PDFs should open in a browser preview or a PDF.js viewer.
-   Images should display in a constrained preview.
-   Preview must not make the storage bucket public.
-   Use short-lived access or authenticated server streaming.
-   Provide a clear fallback to download if preview fails.

### 12.4 Printing

MVP printing is manual: 1. Operator downloads a file or opens its
preview. 2. Operator uses the computer's normal print dialog or local
PDF application. 3. Operator chooses printer settings on the shop
computer. 4. Operator marks the order status.

A web page cannot reliably send jobs silently to a local printer or
guarantee printer-specific options. A local desktop print agent is a
future project.

### 12.5 Filename handling

-   Preserve a safe display filename.
-   Remove path separators and control characters.
-   Do not trust filenames as storage paths.
-   Handle duplicate filenames within an order.
-   Ensure ZIP downloads do not overwrite files with identical names;
    append a safe suffix where necessary.

------------------------------------------------------------------------

## 13. Security, Privacy, and Abuse Prevention

Customer documents may contain personal, academic, employment,
financial, or identity information. Security and privacy are launch
requirements, not optional enhancements.

### 13.1 Authentication and authorisation

-   Clerk protects store dashboard routes.
-   Server validates the Clerk session on every protected operation.
-   Server resolves store membership before accessing store data.
-   Store owners and operators only access stores where they have active
    membership.
-   Never rely on hidden UI elements as access control.
-   Never expose Supabase service-role credentials in client bundles.
-   If RLS is used, test policies for every tenant-sensitive table.

### 13.2 Storage security

-   Bucket must be private.
-   Files are accessible only through authorised server operations or
    short-lived signed URLs.
-   Signed URLs should have short expiry.
-   No permanent public document links.
-   Restrict object access by store and order.
-   Delete files according to the configured retention process.

### 13.3 Upload abuse protection

-   Rate-limit public upload endpoints.
-   Enforce file count and size limits server-side.
-   Validate actual file content.
-   Reject executable and unsupported files.
-   Consider malware scanning before wider rollout.
-   Add bot protection or CAPTCHA only if abuse justifies it.
-   Avoid allowing anonymous users to enumerate orders or stores.

### 13.4 Customer privacy

-   Explain that the uploaded files will be shared with the selected
    store.
-   Explain how long documents are retained.
-   Collect only information needed to fulfil the request.
-   Do not use customer phone numbers for marketing without a separate
    lawful basis and appropriate consent.
-   Avoid logging document contents, signed URLs, or full phone numbers
    unnecessarily.
-   Restrict staff access to documents.
-   Maintain an operational process for deletion requests and security
    incidents.

### 13.5 Operational safeguards

-   Audit status changes.
-   Log sensitive file access where appropriate.
-   Alert administrators to repeated upload abuse.
-   Back up database metadata.
-   Define incident response and file deletion procedures.
-   Review applicable Indian privacy and data-protection requirements
    before public launch.

------------------------------------------------------------------------

## 14. Notifications

### MVP

Store dashboard: - Realtime new-order indicator. - Optional browser
sound. - Visible connection state.

Customer: - On-screen submission confirmation only.

### Later

-   WhatsApp message to customer when order is accepted or ready.
-   SMS fallback.
-   Email receipt.
-   Store-side push notifications.
-   Notification preferences and delivery logs.

Do not make WhatsApp or SMS a dependency for successful order submission
in the MVP.

------------------------------------------------------------------------

## 15. Non-Functional Requirements

### Performance

-   Public store page should load quickly on common mobile networks.
-   Use responsive images and minimal scripts.
-   Avoid loading the entire dashboard order history at once.
-   Paginate orders.
-   Use upload progress indicators.
-   Realtime updates should not require repeated full-page reloads.

### Availability and reliability

-   Failed uploads must be recoverable where possible.
-   Dashboard must refetch data after reconnecting.
-   Order creation must be safe against duplicate submissions.
-   Database errors must produce understandable UI messages.
-   Partial upload failures must not leave misleading orders or orphaned
    files indefinitely.

### Accessibility and usability

-   Mobile-first customer upload page.
-   Keyboard-accessible dashboard.
-   Visible focus states.
-   Proper form labels and error messages.
-   Status must be conveyed with text, not colour alone.
-   Buttons should have clear loading and disabled states.

### Compatibility

Target current versions of: - Chrome on Android and desktop. - Safari on
iOS. - Edge on Windows. - Firefox where practical.

Test the customer upload flow on low- to mid-range Android devices and
slower mobile connections.

### Maintainability

-   TypeScript strict mode.
-   Shared validation schemas.
-   Centralised permission checks.
-   Typed database access.
-   Reusable UI components.
-   Automated tests for tenant isolation and order submission.
-   Environment-specific configuration.

------------------------------------------------------------------------

## 16. Error and Edge Cases

  -----------------------------------------------------------------------
  Scenario                            Expected behaviour
  ----------------------------------- -----------------------------------
  QR points to unknown store          Show "Store link not found" with no
                                      upload option.

  Store is paused                     Show store unavailable; prevent new
                                      submission.

  Store is suspended                  Do not accept submissions; show a
                                      neutral unavailable message.

  Customer leaves required details    Show inline validation.
  blank                               

  Invalid phone number                Ask customer to correct it.

  Unsupported file                    Reject that file and explain
                                      supported formats.

  File exceeds limit                  Show maximum allowed size.

  Network disconnects during upload   Show failure/retry state; do not
                                      claim order submitted.

  One file fails in a multi-file      Explain which file failed; allow
  upload                              retry or removal.

  Customer double-clicks submit       Prevent duplicate order creation.

  Database insert fails after upload  Clean up orphaned uploaded objects
                                      or mark them for cleanup.

  Store dashboard is offline          Reconnect and refetch orders; do
                                      not lose database records.

  Operator opens another store's      Return an unauthorised/not-found
  order URL                           response without leaking data.

  File expired                        Show file unavailable and follow
                                      the store's retention policy.

  Two staff update status             Validate current status and prevent
  simultaneously                      invalid transition.

  Customer submits a very large PDF   Enforce limits and provide a clear
                                      error.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Analytics and Reporting

MVP analytics should be operational, not financial.

Store dashboard: - Orders received today. - New orders. - Printing
orders. - Completed orders. - Cancelled orders. - Recent submissions.

Platform-level metrics: - Registered stores. - Active stores. - Total
submissions. - Upload success/failure rate. - Order completion rate. -
Storage consumption. - Realtime connection errors.

Do not report revenue or profit as platform facts when the system does
not process or verify payments.

------------------------------------------------------------------------

## 18. Testing and Quality Assurance

### 18.1 Unit tests

Test: - Phone validation. - File validation. - Order reference
generation. - Store slug resolution. - Status transition rules. -
File-name sanitisation. - Permission helper functions.

### 18.2 Integration tests

Test: - Clerk authentication and store membership lookup. - Store
creation. - Customer order submission. - Multi-file upload. - Private
storage access. - Order creation and file metadata. - Signed download
generation. - Status update and event creation. - Realtime subscription
and reconnect behaviour. - File expiry cleanup.

### 18.3 Tenant isolation tests

These are mandatory.

Create at least two test stores: - Store A with Owner A. - Store B with
Owner B.

Verify: - Owner A cannot list Store B orders. - Owner A cannot open
Store B order details. - Owner A cannot download Store B files. - Owner
A cannot change Store B order status. - Changing URL IDs or request
payloads does not bypass access checks. - Public customer submission to
Store A cannot be redirected to Store B by editing client-side state.

### 18.4 End-to-end scenarios

1.  Owner registers and creates a store.
2.  Owner downloads QR.
3.  Customer scans or opens QR route.
4.  Customer submits name, phone, and two files.
5.  Order appears in the correct store dashboard.
6.  Operator opens order.
7.  Operator downloads both files.
8.  Operator prints manually.
9.  Operator marks order Printing and then Completed.
10. Dashboard reflects the final state.
11. A second store cannot access the order or files.

### 18.5 Device testing

Test: - Android Chrome. - iPhone Safari. - Windows desktop
Chrome/Edge. - Slow network. - Large but valid PDF. - Multiple images. -
Corrupt PDF. - Repeated submit. - Browser refresh during upload.

------------------------------------------------------------------------

## 19. Deployment and Environments

### Environments

-   Local development.
-   Staging / test.
-   Production.

### Required services

1.  Next.js hosting.
2.  Clerk application.
3.  Supabase project.
4.  Private Supabase Storage bucket.
5.  Domain and HTTPS.
6.  Error monitoring.
7.  Scheduled file cleanup process.

### Environment variables

Example names (values must be configured securely):

``` env
NEXT_PUBLIC_APP_URL=

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Optional monitoring
ERROR_MONITORING_DSN=
```

Rules: - Never commit `.env` files. - Never expose secret keys with
`NEXT_PUBLIC_`. - Use separate Clerk and Supabase projects or
environments for staging and production. - Rotate credentials if
exposed. - Configure Clerk redirect URLs and allowed origins
correctly. - Configure HTTPS before production use.

------------------------------------------------------------------------

## 20. Suggested Development Milestones

The timeline depends on developer availability, design readiness, and
testing. The following is a planning sequence, not a delivery guarantee.

### Milestone 1 -- Foundation

-   Create Next.js TypeScript application.
-   Configure Tailwind and component library.
-   Configure Clerk.
-   Configure Supabase.
-   Implement protected dashboard shell.
-   Create database migrations and base types.

**Exit criteria:** Owner can sign in and reach a protected dashboard.

### Milestone 2 -- Store onboarding and QR

-   Store creation form.
-   Store profile.
-   Unique slug/public identifier.
-   QR generation.
-   QR preview and download.

**Exit criteria:** Owner can create a store and test its QR destination.

### Milestone 3 -- Customer upload

-   Public store route.
-   Store lookup.
-   Customer name and phone form.
-   Multi-file upload.
-   Server-side validation.
-   Private storage.
-   Order creation.
-   Confirmation page.

**Exit criteria:** A customer can submit files to the correct store.

### Milestone 4 -- Store order dashboard

-   Orders list.
-   Order detail.
-   Search and status filters.
-   File preview.
-   Individual download.
-   Download all.
-   Manual print flow.
-   Status updates and event history.

**Exit criteria:** Operator can process an order from receipt to
completion.

### Milestone 5 -- Realtime and hardening

-   Realtime subscription.
-   Reconnect and refetch.
-   Duplicate submission protection.
-   Tenant isolation tests.
-   Rate limiting.
-   File retention cleanup.
-   Error handling and monitoring.

**Exit criteria:** Core workflow passes security and end-to-end tests.

### Milestone 6 -- Pilot

-   Onboard 3--5 shops.
-   Print and place QR posters.
-   Observe real customer submissions.
-   Gather operator feedback.
-   Adjust file limits, labels, and workflow.
-   Fix high-impact usability issues.

**Exit criteria:** Pilot stores can reliably receive and process real
orders.

------------------------------------------------------------------------

## 21. Risks and Mitigations

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Customers upload very large files   Configurable size limits and clear
                                      upload feedback.

  Weak mobile internet                Progress, retry, and idempotent
                                      submission.

  Wrong store receives a file         Resolve store from server-validated
                                      QR slug.

  Private documents are exposed       Private storage, short-lived signed
                                      URLs, tenant authorisation.

  Store misses new orders             Realtime indicator, sound option,
                                      reconnect/refetch.

  Operator forgets to update status   Simple status controls and visible
                                      pending queue.

  Customer submits inappropriate      File validation, abuse controls,
  files                               store-side rejection process.

  Store changes its name              Keep QR identifier stable.

  Browser printing differs by device  Use download/open fallback and
                                      manual printer settings.

  Files remain stored too long        Automated retention and cleanup
                                      job.

  Multiple staff conflict             Atomic status transition and event
                                      history.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 22. Product Decisions -- Confirmed for MVP

The following decisions define the current product:

1.  **Multi-store platform:** multiple independent xerox shops use one
    platform.
2.  **Store-generated QR:** each store creates and downloads its own
    unique QR.
3.  **Physical QR placement:** store displays the QR at its counter,
    entrance, or notice board.
4.  **No customer login:** customer submits as a guest.
5.  **Customer identity:** name and phone number are required.
6.  **Multiple files:** customer can upload multiple PDFs and images in
    one submission.
7.  **Direct store routing:** QR destination determines which store
    receives the order.
8.  **Store dashboard:** incoming orders appear in the correct store's
    dashboard.
9.  **Manual printing:** operator downloads or opens the documents and
    prints using existing equipment.
10. **Order status:** store can manage New, Printing, Completed, and
    Cancelled.
11. **No online payment in MVP:** no payment gateway, checkout, or
    payment processing.
12. **No native app:** customer and store workflows are browser-based.
13. **Technology:** Next.js, TypeScript, Clerk, Supabase PostgreSQL,
    Supabase Storage, and Supabase Realtime.
14. **Privacy:** customer files are private and deleted according to a
    defined retention policy.

------------------------------------------------------------------------

## 23. Future Roadmap (Not MVP)

### Release 2 -- Better order experience

-   Customer status lookup.
-   WhatsApp notifications.
-   Optional print preferences.
-   PDF page count.
-   Page selection.
-   Store staff accounts.
-   Better order filters and reports.

### Release 3 -- Pricing and payments

-   Store-specific price lists.
-   Price estimation.
-   Colour/B&W page pricing.
-   Online payment.
-   Payment verification and refund handling.
-   Digital receipts.

### Release 4 -- Print automation

-   Local print agent for Windows.
-   Printer connection and health checks.
-   Controlled job dispatch.
-   Print queue management.
-   Printer-specific settings.
-   Paper and toner tracking.

### Release 5 -- Larger customers

-   College and university accounts.
-   Office document workflows.
-   Bulk submissions.
-   Multiple branches.
-   Organisation-level reporting.

------------------------------------------------------------------------

## 24. MVP Definition of Done

The MVP is ready for pilot only when all of the following are true:

-   [ ] Store owner can sign up and sign in.
-   [ ] Store owner can create and edit a store profile.
-   [ ] Store owner can generate and download a unique QR.
-   [ ] QR opens the correct store upload page.
-   [ ] Customer can submit name and phone number without an account.
-   [ ] Customer can upload multiple PDFs and images.
-   [ ] File validation and upload limits are enforced server-side.
-   [ ] Customer receives a clear submission confirmation.
-   [ ] Order is stored against the correct store.
-   [ ] New order appears in the correct store dashboard.
-   [ ] Operator can view customer details and file metadata.
-   [ ] Operator can preview or download individual files.
-   [ ] Operator can download all files in an order.
-   [ ] Operator can use the browser/manual print workflow.
-   [ ] Operator can update order status.
-   [ ] Status history is recorded.
-   [ ] Private files cannot be accessed by unauthorised users.
-   [ ] Store A cannot access Store B's orders or documents.
-   [ ] Duplicate submissions are handled safely.
-   [ ] Expired files are deleted by the retention process.
-   [ ] Core mobile and desktop flows pass end-to-end tests.
-   [ ] Production secrets and environment variables are secured.

------------------------------------------------------------------------

## 25. Final Product Summary

QR Xerox is not intended to be a complex e-commerce platform. It is a
lightweight document-submission and order-management tool for local
xerox shops.

The store owner creates a store profile and generates a QR code. The
customer scans that QR, enters their name and phone number, uploads
documents, and submits. The order appears in the correct store
dashboard. The operator downloads or opens the files, prints them using
the existing printer setup, and marks the order completed.

**The MVP's most important promise is simple: customers should not need
to find a shop's WhatsApp number, wait to transfer files at the counter,
or install an application. They scan the shop's QR and send their
documents directly to that shop.**
