const fetch = globalThis.fetch;
const SUPABASE_URL = "https://ydupvcyahyjdvfxxwiti.supabase.co";
const SUPABASE_KEY = "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";

const headers = {
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json"
};

async function testQuery(args) {
  const limit = args?.paginationOpts?.numItems || 25;
  const offset = args?.paginationOpts?.cursor ? parseInt(args.paginationOpts.cursor, 10) : 0;
  const sortBy = args?.sortBy || "match";

  let queryUrl = `${SUPABASE_URL}/rest/v1/jobs?active=eq.true`;
  
  if (args?.search) {
    queryUrl += `&or=(title.ilike.*${encodeURIComponent(args.search)}*,company.ilike.*${encodeURIComponent(args.search)}*)`;
  }
  if (args?.remoteStatus && args.remoteStatus.length > 0) {
    queryUrl += `&remote_status=in.(${args.remoteStatus.map((x) => x.toLowerCase()).join(",")})`;
  }
  if (args?.atsPlatform && args.atsPlatform.length > 0) {
    queryUrl += `&ats_platform=in.(${args.atsPlatform.join(",")})`;
  }
  if (args?.sponsorsVisa !== undefined) {
    queryUrl += `&sponsors_visa=eq.${args.sponsorsVisa}`;
  }

  if (sortBy === "company") {
    queryUrl += `&order=company.asc`;
  } else {
    queryUrl += `&order=date_posted.desc`;
  }

  const limitHeaders = {
    ...headers,
    "Prefer": "count=exact",
    "Range": `${offset}-${offset + limit - 1}`
  };

  console.log("queryUrl:", queryUrl);
  console.log("limitHeaders:", limitHeaders);

  try {
    const res = await fetch(queryUrl, { headers: limitHeaders });
    console.log("res status:", res.status);
    if (!res.ok) {
      console.log("error response:", await res.text());
      return null;
    }
    const jobsData = await res.json();
    const contentRange = res.headers.get("Content-Range") || "";
    const totalCount = parseInt(contentRange.split("/")[1]) || 0;
    console.log("jobs fetched length:", jobsData.length);
    console.log("contentRange:", contentRange);
    console.log("totalCount:", totalCount);
  } catch (e) {
    console.error("fetch failed:", e);
  }
}

testQuery({
  paginationOpts: { numItems: 25, cursor: "0" },
  sortBy: "match"
});
