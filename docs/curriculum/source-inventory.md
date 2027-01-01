# Official source inventory — B.Pharm and Pharm.D

Read-only record of which official documents were opened in Prompt 22, and what they support. No app data, experiment, or mapping was changed. Source text is not reproduced; only references, status, and counts are recorded. Date of check: the sandbox clock read 2026-12-27 at the time of check (user-confirmed project date: 2026-12-25). Confidence: high for what is stated as opened; the rest is marked unverified.

## Documents

| Programme | URL | Title (as shown) | Edition / year | Opened | Lists practical experiments by name | Page numbers recorded |
|---|---|---|---|---|---|---|
| B.Pharm | https://pci.gov.in/documents/1277/Syllabus_B_Pharm_Y4DhvIW.pdf | Rules & Syllabus for the Bachelor of Pharmacy (B. Pharm) Course (Final Scheme & Syllabus, from 2016-17) | 2016-17 scheme | Yes | Yes, by course title in Tables I–VIII (practical courses, e.g. "BP107P Human Anatomy and Physiology – Practical"). Individual experiments are not listed. | No. The text extraction gives no PDF page numbers. Table locations recorded by heading: Tables I–VIII (section 9), IX (credit distribution), X (assessment, section 11). |
| B.Pharm | https://www.pci.nic.in/pdf/Syllabus_B_Pharm.pdf | Same title, PCI legacy host (found by search) | 2016-17 | No: HTTP 500 | Unverified | Unverified |
| B.Pharm 2026 (NEP 2020) | https://pci.gov.in/documents/1455/ (PCI document id 1455, per earlier session) | SYLLABUS BACHELOR OF PHARMACY (B. Pharm) (2026) As per NEP 2020 | 2026 | No: fetch failed; no HTTP status returned this session. Earlier attempt: HTTP 500 | Unverified | Unverified |
| Pharm.D | https://www.pci.nic.in/pdf/PharmD_regu_2008.pdf (found by search) | Pharm.D Regulations 2008 | 2008 | No: HTTP 500 | Unverified | Unverified |
| Pharm.D | https://www.pci.nic.in/pdf/PharmD-Revised-A.pdf (found by search) | Pharm.D Regulations (revised copy) | Unverified edition | No: HTTP 500 | Unverified | Unverified |

Notes:
- Pharm.D: PCI homepage (https://pci.gov.in/en/) was opened, but its visible links did not expose the Pharm.D regulations or syllabus page. No Pharm.D URL was guessed. The two Pharm.D PDFs above appear in search results only.
- Non-official copies (Course Hero, Scribd, Healthpathy, a JNTUK adoption PDF) were seen in search results. They are not used for any count here. A secondary article (Medical Dialogues, 2026-05-06) reports that PCI mandated the NEP 2020 B.Pharm syllabus from 2026-27 and that the 2016-17 scheme continues for older batches. Unverified against the PCI document.

## B.Pharm 2016-17 course count (re-checked from the opened PCI document)

Rows in the course-of-study tables (Tables I–VIII, section 9), counted as printed. The row "BP106RBT / BP106RMT" and the row "BP112RBP" are counted once each, as printed.

| Semester | Table | Rows | Codes |
|---|---|---|---|
| I | I | 12 | BP101T–BP106 (RB/RM), BP107P–BP112 |
| II | II | 10 | BP201T–BP206T, BP207P–BP210P |
| III | III | 8 | BP301T–BP304T, BP305P–BP308P |
| IV | IV | 9 | BP401T–BP405T, BP406P–BP409P |
| V | V | 8 | BP501T–BP505T, BP506P–BP508P |
| VI | VI | 9 | BP601T–BP606T, BP607P–BP609P |
| VII | VII | 6 | BP701T–BP704T, BP705P, BP706PS |
| VIII | VIII | 13 | BP801T, BP802T, BP803ET–BP812ET (10 electives), BP813PW |
| **Total** | | **75** | |

- The app's B.Pharm data has 75 course rows (`src/data/bpharm.ts`). This matches the opened document.
- The earlier figure of "88" is **unreconciled**. The source does not support 88 from the course-of-study tables. Its origin is not recorded in the repo.
- Page numbers for each table are not recorded (extraction gives none).

## Credit and table inconsistencies (from the opened document, not resolved)

- Table IX totals: 209 / 211 / 212 (three variants). Minimum credits stated in section 7.2: 208. Several earlier notes say 208 vs 209/211/212.
- Table I printed total 27/29/30 with footnoted variants. Summed rows give 30 for the full set. Not reconciled.
- Table VIII (BP812ET) has blank hours, tutorial and credits in the extracted table.

## What a verified practical register could be built from today

| Item | Status |
|---|---|
| B.Pharm course titles and codes (2016-17 scheme, 75 rows) | Buildable from the opened PCI document. Page numbers still needed for citation. |
| B.Pharm practical course titles (the "–Practical" and "P" rows) | Buildable (course-level only). |
| Named experiments within practical courses | Blocked: the document does not list them; a separate syllabus or lab manual would be needed. |
| B.Pharm 2026 NEP syllabus | Blocked: document 1455 not reachable this session. |
| Pharm.D course and practical list | Blocked: the PCI Pharm.D regulations PDFs returned HTTP 500 and the Pharm.D page was not found from the homepage. |
| Any mapping of app experiments to official practicals | Blocked on all of the above. No mapping was made. |
