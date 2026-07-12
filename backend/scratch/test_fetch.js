const SUPABASE_URL = "https://ydupvcyahyjdvfxxwiti.supabase.co";
const SUPABASE_KEY = "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";

const SUPABASE_HEADERS = {
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

async function main() {
  const targetUrl = `${SUPABASE_URL}/rest/v1/users?on_conflict=clerk_id`;
  const forwardHeaders = {
    ...SUPABASE_HEADERS,
    "Prefer": "resolution=merge-duplicates"
  };
  
  const userRecord = {
    id: "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
    clerk_id: "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
    email: "kjashwanthreddy2001@gmail.com",
    name: "Jashwanth",
    created_at: 1782460274885,
    creation_time: 1782460274885
  };

  try {
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: forwardHeaders,
      body: JSON.stringify([userRecord])
    });
    console.log("Status:", res.status);
    console.log("Text:", await res.text());
  } catch (err) {
    console.error("Error:", err);
  }
}

main();
