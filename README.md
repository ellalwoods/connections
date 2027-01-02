# Love You Long Time

A small app for remembering to reach out to the people you love. It's plain HTML, CSS and JavaScript, with nothing to build.

**Nobody's details belong in this repo.** Friends are stored only on your own devices, plus an encrypted copy in Supabase if you turn syncing on.

- `js/store.js` saves everything on the device. Dates are kept as "days from today" and moved along as days pass.
- `js/sync.js` keeps phone and laptop the same. Everything is encrypted with your key before it's sent. If the key is lost, nobody can recover the data.
- `js/app.js` is the pages and what the buttons do. `js/ui.js` is the look, `js/art.js` the drawings, `js/cities.js` the city stamps, `js/open.js` the opening.
- `js/pro.js` and `pro.css` are the professional side, Long Time. It keeps its own people and settings and shares only the storage and the sync key.
- `js/table.js` is the spreadsheet view both sides use.
- `js/plan.js` decides who comes up on which day, one a day at most.
- `supabase/lylt.sql` sets up syncing. Paste it into Supabase's SQL Editor once and press Run.
- `tests/e2e.js` clicks through the app on a pretend phone and laptop, against a local copy of the database.

Still to come: notifications and the calendar feed.
