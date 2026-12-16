# SBFFC College Bowl Pick 'Em 2026–27

A static GitHub Pages table for the ESPN Bowl Mania group. It shows one row per ESPN entry, one column per proposition, confidence points, current score/record, participant search, sortable game columns, and a sticky participant column.

## Run locally

From this folder:

```bash
python -m http.server 8000
```

Open <http://localhost:8000>.

## Publish with GitHub Pages

1. Create a new GitHub repository (for example, `bowl-mania-picks`).
2. Upload/push the contents of this folder to the repository's `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
5. The site will be published at `https://YOUR-USERNAME.github.io/REPOSITORY/`.

## Automatic data refresh

The GitHub Actions workflow in `.github/workflows/update.yml` runs every 30 minutes and can also be run manually from **Actions → Update Bowl Mania picks → Run workflow**. It requests all three ESPN pages (offsets 0, 30, and 60), normalizes the 67 entries, and commits `data/data.json` only when it changes.

The updater uses the public-facing ESPN group-picks endpoint and does not contain an ESPN password or session cookie. If ESPN starts requiring authentication for this endpoint, the workflow will fail safely and keep the last good data file; check the Actions log for the response error.

## Data behavior

- The 47 propositions and outcome/team mappings are stored in `data/games.json`.
- Picks are mapped by ESPN proposition and outcome IDs, not by guessing from team names.
- A blank cell means ESPN did not return that entry's pick in the group-picks feed.
- Overall score and win-loss record come directly from each entry's ESPN score object.
- Game headers use the two ESPN outcome names. Some CFP advancement propositions are therefore labeled as bowl-winner matchups (for example, “Rose Bowl Winner vs Peach Bowl Winner”).
