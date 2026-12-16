Bowl Mania Picks - team summary subheaders

Replace these two files in the root of your GitHub repository:
- app.js
- styles.css

The game header will now have two additional rows. Each row shows one team's abbreviation, the number of entries currently picking that team, and the average confidence points among those picks.

Example: UNT (27), 18.5
         BUFF (17), 5.7

Counts and averages are recalculated from the latest data/data.json whenever the page loads. The summaries include all entries, not only entries matching the search box.
