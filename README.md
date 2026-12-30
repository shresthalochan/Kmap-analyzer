# K-Map Analyzer

An educational, client-side Karnaugh map solver and answer-verification workbench. It supports 2–6 variables, don't-care minterms, SOP/POS minimization, alternative minimum covers, Boolean expression verification, and group-pattern verification. The visual grouping tools show solver-generated groups on the map and let users build and validate their own groups.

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

## Visual grouping

- **Automatic groups:** choose SOP or POS and a minimum solution to display its groups on the K-map. Each group has a matching colour chip in the solution list; overlapping groups are shown with multiple outlines.
- **Manual groups:** enable **Select cells**, tap the cells belonging to one group, then create the group. The selection must be exactly one Boolean cube: its size is a power of two, all selected cells match one `0`/`1`/`-` pattern, and it contains only required cells plus optional don't-cares. The check is performed in minterm space, so Gray-code edge wraparound is supported.
- **Validate manual grouping:** checks that all required 1-cells (SOP) or 0-cells (POS) are covered, no group includes a forbidden cell, and reports whether the grouping matches the solver's minimum term/literal cost.

Tap cells outside selection mode to edit their values as before. Editing the function resets manual groups because they may no longer be valid.

## Minimization objective

The solver minimizes the number of terms first and the total number of literals second. It enumerates all covers achieving that lexicographic cost, subject to a safety limit of 10,000 covers.

## Important scope note

This is an initial implementation. It should be treated as a development baseline, not yet as a formally validated reference calculator. More comprehensive randomized and edge-case testing, especially for exhaustive enumeration and parser behavior, is required before relying on it for assessed work.
