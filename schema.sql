-- ============================================================
-- Insider Alpha — insider_trades table
-- ============================================================

create table if not exists public.insider_trades (
  id              bigserial primary key,
  ticker          text          not null,
  company_name    text          not null,
  insider_name    text          not null,
  title           text,
  transaction_type text         not null check (transaction_type in ('Buy', 'Sell')),
  value_usd       numeric(20,2) not null,
  price           numeric(14,4) not null,
  shares          bigint        not null,
  trade_date      date          not null,
  is_cluster      boolean       not null default false,
  filed_at        timestamptz   not null default now(),
  source_url      text,
  created_at      timestamptz   not null default now()
);

-- Indexes tuned for the two main queries: "today's biggest buys" and "by ticker".
create index if not exists idx_insider_trades_date_value
  on public.insider_trades (trade_date desc, value_usd desc);

create index if not exists idx_insider_trades_ticker
  on public.insider_trades (ticker, trade_date desc);

create index if not exists idx_insider_trades_filed_at
  on public.insider_trades (filed_at desc);

-- Row-level security: read is public, writes locked to service role.
alter table public.insider_trades enable row level security;

create policy "public can read insider_trades"
  on public.insider_trades for select
  to anon, authenticated
  using (true);

-- Seed a handful of rows so the UI has something to show before the SEC ingest is wired.
insert into public.insider_trades
  (ticker, company_name, insider_name, title, transaction_type, value_usd, price, shares, trade_date, is_cluster) values
  ('NVDA', 'NVIDIA Corporation',     'Huang, Jensen',    'CEO & Founder',         'Buy',  12400000.00, 410.22,  30232, '2026-05-08', true),
  ('TSLA', 'Tesla, Inc.',            'Musk, Elon',       'CEO',                    'Buy',   8750000.00, 245.10,  35700, '2026-05-08', false),
  ('META', 'Meta Platforms, Inc.',   'Zuckerberg, Mark', 'CEO & Chairman',         'Sell', 22100000.00, 502.55,  43975, '2026-05-08', false),
  ('JPM',  'JPMorgan Chase & Co.',   'Dimon, James',     'Chairman & CEO',         'Buy',   5200000.00, 195.40,  26611, '2026-05-07', true),
  ('AMD',  'Advanced Micro Devices', 'Su, Lisa',         'President & CEO',        'Buy',   3900000.00, 162.83,  23952, '2026-05-07', false),
  ('PLTR', 'Palantir Technologies',  'Karp, Alexander',  'CEO',                    'Sell',  6300000.00,  28.41, 221752, '2026-05-07', false),
  ('COST', 'Costco Wholesale',       'Vachris, Ron',     'CEO',                    'Buy',   1850000.00, 815.20,   2270, '2026-05-06', false),
  ('GOOGL','Alphabet Inc.',          'Pichai, Sundar',   'CEO',                    'Sell',  9400000.00, 178.66,  52617, '2026-05-06', true),
  ('BRK.B','Berkshire Hathaway',     'Buffett, Warren',  'Chairman & CEO',         'Buy',   4700000.00, 442.10,  10631, '2026-05-06', false),
  ('AAPL', 'Apple Inc.',             'Cook, Tim',        'CEO',                    'Sell',  7200000.00, 218.32,  32978, '2026-05-05', false);
