# Google Play Console answers — Timekeeper Work (DRAFT)

> **DRAFT for the owner and legal counsel.** Every answer must match the privacy policy (`privacy-policy-draft.*.md`, once approved) and
> the signed consent form. Nothing here is a credential: the reviewer's test account is created by the owner and typed into Play Console
> only, never into this repository. Facts come from `apps/mobile/app.json`, `apps/mobile/README.md` and the privacy policy draft.

Account: **Personal** developer account (identity verified). App name `Timekeeper Work`, package `mn.timekeeper.work`, **Free**.

## 1. App content (Play Console → Policy and programs → App content)

| Question                                              | Answer                                                                                                                                                                                                                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy policy                                        | `https://<domain>/privacy` (the public page; live only after counsel approves the text, see `apps/web/README.md`)                                                                                                                                                     |
| Ads                                                   | **No**, the app contains no ads                                                                                                                                                                                                                                       |
| App access                                            | **Restricted** (sign-in needed): give Google a **test organization and a test employee account** (organization code, username, password) in the form                                                                                                                  |
| Target audience and content                           | **18 and over** (employees); not designed for children                                                                                                                                                                                                                |
| News app / COVID-19 / government / financial / health | **No** to each                                                                                                                                                                                                                                                        |
| Data safety                                           | see section 2                                                                                                                                                                                                                                                         |
| Content rating (IARC questionnaire)                   | Category: **Utility, productivity, communication or other**. No violence, sexual content, language, controlled substances, gambling; no user-to-user communication; **shares location: no** with other users (location goes only to the employer's attendance record) |
| Advertising ID                                        | **The app does not use it** (no ads, no analytics SDK)                                                                                                                                                                                                                |
| Sensitive permissions: background location            | see section 3                                                                                                                                                                                                                                                         |
| Foreground service permission                         | see section 4                                                                                                                                                                                                                                                         |

## 2. Data safety form

Does the app collect or share user data? **Yes, it collects; it does not share.** ("Share" in Google's sense means sending to a third party;
the employer's own HR and administrators are the service's users and the data controller, and our hosting is a service provider acting on
instructions, which Google does not count as sharing.)

Is all data encrypted in transit? **Yes** (HTTPS). Can users request that data is deleted? **Yes** (ask HR; the privacy policy, section 7).
Does the app follow the Families policy? **No** (not for children). Independent security review? **No**.

| Data type (Google's name)                                                        | Collected                                | Required or optional | Purpose                               | Shared |
| -------------------------------------------------------------------------------- | ---------------------------------------- | -------------------- | ------------------------------------- | ------ |
| **Location: precise location**                                                   | Yes                                      | Required             | App functionality (attendance)        | No     |
| Location: approximate location                                                   | No                                       | n/a                  | n/a                                   | No     |
| **Personal info: name**                                                          | Yes                                      | Required             | App functionality, account management | No     |
| **Personal info: user IDs** (employee code, sign-in name)                        | Yes                                      | Required             | App functionality, account management | No     |
| **Device or other IDs** (an app installation identifier)                         | Yes                                      | Required             | App functionality, security           | No     |
| **App activity: other actions** (arrival and departure events, consent record)   | Yes                                      | Required             | App functionality                     | No     |
| App info and performance (crash logs, diagnostics)                               | No (the on-phone log stays on the phone) | n/a                  | n/a                                   | No     |
| Photos and videos, audio, files, contacts, calendar, messages, financial, health | **No**                                   | n/a                  | n/a                                   | n/a    |

Notes for the form's free-text boxes: the camera is used only to scan the registration QR code, no image is stored; the phone's position
checks stay on the phone, only the arrival and departure events (with the position at that moment) are uploaded; exact coordinates are
erased after 30 days (privacy policy, section 5).

## 3. Background location declaration (Permissions declaration form)

**Feature that needs background location:** automatic arrival and departure recording at the employee's workplace. The employer defines
the workplace area (a place with a radius); the app records an **arrival** when the phone enters it and a **departure** when it leaves,
while the app is not on screen, so the employee does not have to open the app at the door.

**Why foreground-only location is not enough:** a person arrives and leaves with the phone in a pocket and the app closed. Arrival time is
the product's core result (on time, late, left early, absent). Opening the app by hand each time would be forgotten and would make the
record unreliable, which is exactly what the employer replaced.

**What the user sees:** a prominent explanation and the signed consent form before use; the system's permission prompts; while a workplace is
on the day's schedule a persistent notification «Ирцийн бүртгэл ажиллаж байна» (attendance recording is running); the on-phone log of the
last actions («Утас» tab). Location is checked only while a workplace is on that day's schedule (about every 5 minutes, plus the system
geofence), never for advertising, and no trail of movements is stored on the server.

**Core functionality and alternatives:** the app cannot meet its purpose without it. If an employee does not consent, the employer records
that person's attendance another way (for example HR enters it by hand) and the employee is not treated worse (privacy policy, section 7).

## 4. Foreground service declaration

Permission: foreground service of type **location**. Use: the position checks that detect arrival and departure run as a foreground service
with the visible notification above, because Android stops ordinary background work on many phones (found on real Xiaomi / Redmi phones in
the pilot). It runs only while a workplace is on the day's schedule.

## 5. Video for Google (about 30 to 60 seconds, a screen recording from a real phone)

1. Open the app: the sign-in screen, then sign in with the test account.
2. Show the consent / permission explanation and the system location permission («Allow all the time»).
3. Show the notification «Ирцийн бүртгэл ажиллаж байна» in the notification shade.
4. Show an **arrival**: a test place is next to the phone; the app is closed; the event appears in «Өнөөдөр» (Today) with the time.
5. Show a **departure** the same way, then the «Утас» tab with the last actions.
6. Say in one sentence (voice or a text card): «Location is used only to record arrival and departure at the workplace.»

## 6. Other permissions to explain if asked

| Permission             | Why                                                                            |
| ---------------------- | ------------------------------------------------------------------------------ |
| CAMERA                 | Scan the registration QR code once; no image is stored                         |
| POST_NOTIFICATIONS     | The recording notification and messages about attendance                       |
| RECEIVE_BOOT_COMPLETED | Restart the position watching after the phone restarts (Android job scheduler) |
| Record audio           | Not used (blocked in the app)                                                  |

## 7. Store listing (short, to adjust)

- **Short description (80 characters):** Ажлын байрны ирцийг утсаараа автоматаар бүртгэнэ.
- **Full description:** Timekeeper Work нь байгууллагын ажилтнуудад зориулсан ирцийн апп. Ажлын байрны бүсэд орох, гарах үед ирцийг автоматаар
  бүртгэж, өөрийн ирцийн түүхийг харуулна. Ашиглахын тулд ажил олгогч танд бүртгэл үүсгэж, гарын үсэгтэй зөвшөөрлийн хуудас авсан байх ёстой.
  Байршил зөвхөн ирэх, гарах үйл явдлыг бүртгэхэд ашиглагдана.
- Screenshots: the Today screen, History, Phone tab (a test account, no real names).

## 8. Open points (not answered here)

- The privacy policy draft (section 6) still says backups stay on the same server and has a placeholder for an off-server copy. Backups are now
  also copied (encrypted) to **Backblaze B2**: counsel must add it to the policy and to the foreign-processor register (PRD 15.3) before the
  Data safety form and the policy are final.
- UptimeRobot and Healthchecks.io receive only up/down pings (no personal data); list them for counsel anyway.
- Developer name shown on the listing is the account name; check it in Play Console → Developer account.
