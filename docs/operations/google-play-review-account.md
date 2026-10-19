# Google Play review account (demo organization)

Google reviewers cannot register a phone by scanning a QR at a workplace, so Play Console → App content → **App access** needs a demo
account they can use. This runbook prepares one. Do it in the week you submit a build for review; refresh it before every new submission.

Rules: the demo organization holds **no real person's data**; passwords are typed only into Play Console and a password manager, never
into the repository, chat or documents.

## 1. Create the demo organization (Super Admin)

1. Sign in at `/platform` and create an organization (`POST /tenants`), for example name «Tsagchin Demo», code `tsagchin-demo`, with its
   own Org Admin (a mailbox you control, for example a `+demo` address).
2. Sign in as that Org Admin, change the one-time password, and set up the authenticator.
3. Create one place (a real public place near you is fine) and the working week, so a check-in has somewhere to happen.

## 2. Demo consent text

Registration needs a signed consent, and the consent text must not be a draft in production.

1. Write a short, neutral text for the demo organization only (line 1 title, other lines paragraphs, `#` lines are comments), see
   `docs/consent/consent-v2-draft.mn.txt` for the format. Say plainly that it is a demonstration organization. Counsel approves the
   real text separately.
2. Load and activate it for the demo organization only (on the server, in the api container):
   `node dist/cli/load-consent-text.js --org tsagchin-demo --version demo-1 --file <path> --activate`.

## 3. Demo employees

Create three employees (names such as «Demo Ажилтан 1») in the web app, then for each:

1. Employees → the employee → create the sign-in account (the system shows a one-time password once; copy it at once).
2. Print the consent form (Consent → print), then mark it signed with its form code and today's date (`mark-signed`). No real signing is
   needed for a demo person, so say so in the audit reason if asked.
3. Sign in once on a phone with the one-time password and set the permanent password (a one-time password cannot be handed to a
   reviewer). Use the **same** permanent password for all demo employees only if you accept sharing it; otherwise give Google just one
   employee in Play Console and keep the other two as spares.

## 4. QR for the reviewer

The reviewer's phone must scan a QR with its camera.

1. As Org Admin create a **shared onboarding QR** with `expiresInHours` 720 (the maximum, 30 days) and `maxUses` high enough for review
   rounds (for example 50). It works for first registration only; one employee registers one phone once.
2. Save the QR image and host it at a **static link** (for example a public image in a private-looking address you control). Do not put
   it in the repository.
3. Make a short screen recording (2 to 3 minutes, unlisted video link): scan the QR, sign in, allow location "all the time", the
   notification, one arrival and one departure. The same video serves the background location declaration.

## 5. What to type in Play Console → App access

Choose "All or some functionality is restricted", add one instruction set:

- Name: `Employee demo account`
- Username / password: the demo employee's sign-in and permanent password (type them only there and keep a copy in the password manager).
- Other instructions (500 characters at most), for example:
  `Open the app, scan the QR at <static link> with the phone camera, enter organization code tsagchin-demo and the username and password above. Video: <link>. Location is needed to record arrival and departure at the workplace. Support: <support email>.`
- Tick that all functionality is available with these details, and no other credentials are needed.

## 6. Before every new submission

1. Check the QR is still valid (it expires after 30 days) and has uses left; create a new one and update the static link and the Play
   Console text if not.
2. A phone that already registered an employee cannot register that employee again: issue a **replacement QR** for that employee
   (single use), or use a fresh demo employee, and update Play Console.
3. Sign in once with the account in Play Console to confirm it still works; fix the password in Play Console if it changed.

## 7. Cleanup

When the app is approved, or after a rejected round, disable or archive the spare demo employees and expire the shared QR. There is no
employee delete (see `apps/api/src/employees/README.md`); archiving is enough. Never reuse the demo organization for real people.
