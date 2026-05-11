import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ════════════════════════════════════════════════════════════════════
//  INGEST-TRADES  ·  Supabase Edge Function
//  Fetches insider trades from Financial Modeling Prep, filters to
//  open-market Buy/Sell only, deduplicates, inserts, detects clusters.
//
//  Deploy:   supabase functions deploy ingest-trades
//  Invoke:   curl -X POST https://<project>.supabase.co/functions/v1/ingest-trades \
//              -H "Authorization: Bearer <anon-key>"
//  Schedule: set up a pg_cron job or external cron to POST every 15 min.
//
//  Required secrets (set via `supabase secrets set`):
//    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, FMP_API_KEY
// ════════════════════════════════════════════════════════════════════

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ─── Types ──────────────────────────────────────────────────────────

interface FMPInsiderTrade {
  symbol: string;
  filingDate: string;
  transactionDate: string;
  reportingName: string;
  typeOfOwner: string;
  acquistionOrDisposition: string;
  transactionType: string;
  securitiesOwned: number;
  securitiesTransacted: number;
  price: number;
  companyCik: string;
  link: string;
}

interface FMPProfile {
  symbol: string;
  companyName: string;
}

// ─── Helpers ────────────────────────────────────────────────────────

const TX_MAP: Record<string, string> = {
  "P-Purchase": "Buy",
  "S-Sale": "Sell",
};

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatName(raw: string): string {
  const parts = raw.trim().split(/\s+/);
  if (parts.length < 2) return titleCase(raw);
  const last = parts[0].replace(/,$/, "");
  const rest = parts.slice(1).join(" ");
  return `${titleCase(last)}, ${titleCase(rest)}`;
}

function mapOwnerType(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("ceo")) return "CEO";
  if (lower.includes("cfo")) return "CFO";
  if (lower.includes("coo")) return "COO";
  if (lower.includes("president")) return "President";
  if (lower.includes("director")) return "Director";
  if (lower.includes("10 percent")) return "10% Owner";
  if (lower.includes("officer")) return "Officer";
  return titleCase(raw) || "Officer";
}

// ─── Normalize one FMP record → insider_trades row ──────────────────

function normalize(r: FMPInsiderTrade) {
  const txType = TX_MAP[r.transactionType];
  if (!txType) return null;

  const shares = Math.abs(r.securitiesTransacted || 0);
  const price = r.price || 0;
  const value = shares * price;

  if (value < 10_000 || shares === 0) return null;

  return {
    ticker: r.symbol.toUpperCase(),
    company_name: r.symbol.toUpperCase(),
    insider_name: formatName(r.reportingName || "Unknown"),
    title: mapOwnerType(r.typeOfOwner || ""),
    transaction_type: txType,
    value_usd: Math.round(value * 100) / 100,
    price: Math.round(price * 10000) / 10000,
    shares,
    trade_date: r.transactionDate,
    is_cluster: false,
    source_url: r.link || null,
  };
}

// ════════════════════════════════════════════════════════════════════
//  HANDLER
// ════════════════════════════════════════════════════════════════════

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const apiKey = Deno.env.get("FMP_API_KEY");
    if (!apiKey) return json({ error: "FMP_API_KEY not set" }, 500);

    // ── 1. Fetch recent insider trades ──────────────────────────────

    const res = await fetch(
      `https://financialmodelingprep.com/api/v4/insider-trading?page=0&apikey=${apiKey}`,
    );
    if (!res.ok) throw new Error(`FMP API returned ${res.status}`);

    const raw: FMPInsiderTrade[] = await res.json();

    // ── 2. Filter & normalize ───────────────────────────────────────

    const candidates = raw.map(normalize).filter(Boolean) as ReturnType<
      typeof normalize
    >[];

    if (!candidates.length) {
      return json({
        ingested: 0,
        skipped: raw.length,
        message: "No open-market trades in batch",
      });
    }

    // ── 3. Resolve company names via batch profile lookup ───────────

    const tickers = [...new Set(candidates.map((c) => c!.ticker))];

    const profileRes = await fetch(
      `https://financialmodelingprep.com/api/v3/profile/${tickers.join(",")}?apikey=${apiKey}`,
    );
    if (profileRes.ok) {
      const profiles: FMPProfile[] = await profileRes.json();
      const nameMap = new Map(
        profiles.map((p) => [p.symbol.toUpperCase(), p.companyName]),
      );
      for (const c of candidates) {
        c!.company_name = nameMap.get(c!.ticker) || c!.ticker;
      }
    }

    // ── 4. Deduplicate against existing rows ────────────────────────

    const oldestDate = candidates.reduce(
      (min, c) => (c!.trade_date < min ? c!.trade_date : min),
      candidates[0]!.trade_date,
    );

    const { data: existing } = await supabase
      .from("insider_trades")
      .select("ticker, insider_name, trade_date, shares")
      .in("ticker", tickers)
      .gte("trade_date", oldestDate);

    const existingKeys = new Set(
      (existing || []).map(
        (e) => `${e.ticker}|${e.insider_name}|${e.trade_date}|${e.shares}`,
      ),
    );

    const newTrades = candidates.filter(
      (t) =>
        !existingKeys.has(
          `${t!.ticker}|${t!.insider_name}|${t!.trade_date}|${t!.shares}`,
        ),
    );

    // ── 5. Insert ───────────────────────────────────────────────────

    let inserted = 0;

    if (newTrades.length) {
      const { error } = await supabase.from("insider_trades").insert(newTrades);

      if (error) throw error;
      inserted = newTrades.length;
    }

    // ── 6. Cluster detection ────────────────────────────────────────
    //    A "cluster buy" = 2+ distinct insiders buying the same ticker
    //    within a 7-day window. We scan the last 30 days.

    if (inserted > 0) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);
      const cutoffISO = cutoff.toISOString().slice(0, 10);

      const { data: recentBuys } = await supabase
        .from("insider_trades")
        .select("id, ticker, insider_name, trade_date")
        .eq("transaction_type", "Buy")
        .gte("trade_date", cutoffISO);

      if (recentBuys?.length) {
        // Group by ticker, collect unique buyers
        const tickerBuyers = new Map<string, Set<string>>();
        for (const b of recentBuys) {
          if (!tickerBuyers.has(b.ticker))
            tickerBuyers.set(b.ticker, new Set());
          tickerBuyers.get(b.ticker)!.add(b.insider_name);
        }

        const clusterTickers = [...tickerBuyers.entries()]
          .filter(([, buyers]) => buyers.size >= 2)
          .map(([ticker]) => ticker);

        if (clusterTickers.length) {
          await supabase
            .from("insider_trades")
            .update({ is_cluster: true })
            .in("ticker", clusterTickers)
            .eq("transaction_type", "Buy")
            .gte("trade_date", cutoffISO);
        }
      }
    }

    return json({
      ingested: inserted,
      duplicates_skipped: candidates.length - newTrades.length,
      total_fetched: raw.length,
      filtered_to: candidates.length,
    });
  } catch (err) {
    console.error("[ingest-trades]", err);
    return json({ error: (err as Error).message }, 500);
  }
});
