# GearlyGym online

Online challenges for a small group of friends, without a server of your own: a free Supabase
project (`gearlygym`, Frankfurt) answers a handful of `gg_*` functions. There are no accounts:
each phone keeps a random code (`S.online.secret`) and a name picked once.

- **Challenges**: push-ups, squats, sit-ups, pull-ups, burpees, lunges, dips, jumping jacks,
  plank, running (km), steps, water, workouts. A 6-letter code to join; boards by score or by
  days in a row; "cheer" a friend (at most 5 a day to one person).
- **Ranks** by XP: Rookie, Bronze, Silver, Gold, Platinum, Diamond, Master, Champion. Every rep,
  second, metre or step earns some; a cheer you get is 10.
- **Profiles**: rank, XP, days in a row, best run, active days, all-time totals, and the
  character you are most like (from what earns you the most XP, or Rock Lee for a 14-day run).
- **Admin**: the first player to pick a name is the admin. Only the admin renames players,
  removes a player, deletes a challenge or gives bonus XP (Settings → Admin panel, or the shield
  on the Challenges screen). Players cannot change their own name.
- **Steps from Apple Health**: an iPhone Shortcut posts today's steps to `gg_steps_put`; Home
  picks them up when GearlyGym opens. The steps to build it are in the Steps sheet.

The free plan pauses a project after a week with no use; open the Supabase dashboard to wake it.
The tables are closed to the public key; only the functions are callable, and each checks the
phone's code. The database lives in the Supabase project's migrations.
