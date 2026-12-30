# K-Map Analyzer

An educational, client-side Karnaugh map solver and answer-verification workbench. The initial implementation supports 2–6 variables, don't-care minterms, SOP/POS minimization, alternative minimum covers, Boolean expression verification, and group-pattern verification.

## Run locally

Requires Node.js for tests. The website itself is static.

```bash
npm test
npm run dev
```

Open http://localhost:8080.

## Deploy to GitHub Pages

1. Create a GitHub repository named `kmap-analyzer` (or another name).
2. Upload/push the contents of this folder to the repository root.
3. In Settings → Pages, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Save and wait for the Pages deployment.

## Input conventions

- Minterms are decimal indices, comma-separated.
- Variables are ordered A, B, C, D, E, F; A is the most significant bit.
- Unlisted minterms are 0; don't-care entries are X.
- Expression syntax: `+` for OR, adjacency or `.` for AND, apostrophe for postfix NOT, `!` for prefix NOT, and parentheses.
- Group patterns use `0`, `1`, and `-`, in variable order. Example: `10--` for a four-variable group.

## Minimization objective

The solver minimizes the number of terms first and the total number of literals second. It enumerates all covers achieving that lexicographic cost, subject to a safety limit of 10,000 covers.

## Important scope note

This is an initial implementation. It should be treated as a development baseline, not yet as a formally validated reference calculator. More comprehensive randomized and edge-case testing, especially for exhaustive enumeration and parser behavior, is required before relying on it for assessed work.
