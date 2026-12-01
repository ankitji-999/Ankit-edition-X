# Security Specification (TDD for Firestore)

## Data Invariants
1. A portfolio project must have a valid non-empty `id`, `title`, and `category`.
2. `category` must be one of "Cinematic", "Reels/Shorts", or "YouTube".
3. `tools` must be an array of strings.
4. `highlights` must be an array of strings.
5. Anyone can read standard projects.
6. Writes (create, update, delete) must conform to strict schema properties.

## Dirty Dozen Payloads (Vulnerability Scenarios to Prevent)
1. **Empty Project ID**: `{ title: "A", category: "Cinematic" }` -> Rejects missing required keys.
2. **Invalid Category Type**: `{ id: "1", title: "A", category: "Vlog", duration: "1:00", views: "10", tools: [], highlights: [], thumbnail: "x", embedHint: "y" }` -> Category mismatch.
3. **Giant Payload**: `{ id: "1", ...lots of mega bytes }` -> String size limit violation.
4. **Incorrect ID Match**: Writing document under `/projects/someid` but the document block contains `id: "anotherid"`.
5. **No Validation Update**: Attempting to injection of invalid keys on update.

## Final Rules Draft
The security rules defined in `firestore.rules` will enforce this validation.
