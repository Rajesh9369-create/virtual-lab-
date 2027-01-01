# Experiment intake template

Use this to propose experiment entries for the curriculum register. Nothing here adds a record to the app. Records enter the register only through a reviewed change.

## Format

File: JSON, format string `pvl-curriculum-import/1`.

```json
{
  "format": "pvl-curriculum-import/1",
  "entries": [
    {
      "id": "exp-<programme>-<course>-<slug>",
      "code": "<official practical code or number as printed>",
      "title": "<title as printed in the source>",
      "parentCourseCode": "<course code in the register, e.g. BP406P>",
      "sourceDocumentId": "<id of a registered source document>",
      "sourcePage": "<page in the source, or null if not captured>",
      "verification": "SOURCE VERIFICATION REQUIRED",
      "reviewer": null,
      "reviewDate": null,
      "engineCategory": null,
      "implementation": "PLANNED",
      "linkedAppExperimentId": null
    }
  ]
}
```

Validate before review:

```
node scripts/validate-curriculum-import.mjs path/to/intake.json
```

Exit code 0 means every rule passed. Exit code 1 lists each rejected entry and the rule it broke.

## Fields

| Field | Who fills it | Rule |
|---|---|---|
| `id` | Proposer | Unique across the register and the import. |
| `code` | Proposer, from the source | Unique. Must match the source as printed. |
| `title` | Proposer, from the source | Required. Do not paraphrase a title and call it official. |
| `parentCourseCode` | Proposer | Must be a course already in the register. |
| `sourceDocumentId` | Proposer | Required. Must be a registered source document. |
| `sourcePage` | Proposer | Required before `VERIFIED`. Null otherwise. |
| `verification` | Faculty reviewer | One of: `VERIFIED`, `SOURCE VERIFICATION REQUIRED`, `FACULTY REVIEW REQUIRED`. Proposers use `SOURCE VERIFICATION REQUIRED`. |
| `reviewer` | Faculty reviewer | Required before `VERIFIED`. Name or role of the person who checked the entry. |
| `reviewDate` | Faculty reviewer | Required before `VERIFIED`. `YYYY-MM-DD`. |
| `engineCategory` | Reviewer | Null unless an existing engine category truly fits. Never invented. |
| `implementation` | Reviewer | `PLANNED` or `AVAILABLE`. `AVAILABLE` only if the app implements the procedure. |
| `linkedAppExperimentId` | Reviewer | Null unless a real, reviewed mapping exists. Must be an existing app experiment and the entry must be `VERIFIED`. |

## What a faculty reviewer must confirm

1. The `code` and `title` match the official source as printed.
2. The `sourcePage` is the page where the experiment appears.
3. The experiment belongs under the stated `parentCourseCode`.
4. The procedure is the one the official source describes. The reviewer must not accept a procedure from memory or from another programme.
5. If `linkedAppExperimentId` is set, the app experiment covers the same procedure. Otherwise leave it null.
6. Set `reviewer` and `reviewDate` only after items 1–5 are checked.

## What the proposer must not do

- Do not invent an experiment name, quantity, procedure, reference or page.
- Do not map a Pharm.D demonstration to a B.Pharm practical, or the reverse.
- Do not set `VERIFIED` yourself. Only a faculty reviewer may change `verification`.
- Do not claim syllabus coverage from a partial list.

## Rules enforced by the validator

- Missing or unknown source is rejected.
- Duplicate `id` or `code` (within the import or against the register) is rejected.
- `VERIFIED` without `sourcePage`, `reviewer` and `reviewDate` is rejected.
- An unknown `parentCourseCode` is rejected.
- A `linkedAppExperimentId` that is not an app experiment is rejected.
- A mapping on an entry that is not `VERIFIED` is rejected.

The validator does not check the science or the source text. Those checks remain with the faculty reviewer.

## Test data

Fixtures in `tests/curriculum/fixtures/` are test data. They are marked `_testData` and are never loaded into the app.
