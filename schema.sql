-- Run once in Cloudflare dashboard -> D1 -> your database -> Console.
CREATE TABLE IF NOT EXISTS plays (
  day TEXT NOT NULL,
  game TEXT NOT NULL,
  mode TEXT NOT NULL,
  country TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, game, mode, country)
);
