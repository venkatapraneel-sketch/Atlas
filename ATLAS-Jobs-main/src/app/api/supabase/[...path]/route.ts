import { NextRequest, NextResponse } from 'next/server';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ydupvcyahyjdvfxxwiti.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";

const SUPABASE_HEADERS = {
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

/**
 * Supabase reverse proxy.
 * All requests to /api/supabase/* are forwarded to the real Supabase REST API.
 * This avoids CORS issues and prevents exposing the Supabase key to the browser.
 */
async function proxyToSupabase(req: NextRequest, path: string[]): Promise<NextResponse> {
  try {
    const supabasePath = path.join('/');
    const searchStr = req.nextUrl.search || '';
    const targetUrl = `${SUPABASE_URL}/${supabasePath}${searchStr}`;

    // Forward request headers, merging with auth
    const forwardHeaders: Record<string, string> = { ...SUPABASE_HEADERS };
    const prefer = req.headers.get('Prefer');
    if (prefer) forwardHeaders['Prefer'] = prefer;
    const rangeHeader = req.headers.get('Range');
    if (rangeHeader) forwardHeaders['Range'] = rangeHeader;

    let body: string | undefined = undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      body = await req.text();
    }

    const fetchOptions: RequestInit = {
      method: req.method,
      headers: forwardHeaders,
    };
    if (body !== undefined) {
      fetchOptions.body = body;
    }

    const supabaseRes = await fetch(targetUrl, fetchOptions);

    // Forward response headers, excluding hop-by-hop and content encoding/length headers
    const responseHeaders: Record<string, string> = {};
    const excludedHeaders = [
      'transfer-encoding',
      'connection',
      'keep-alive',
      'content-encoding',
      'content-length'
    ];
    supabaseRes.headers.forEach((value, key) => {
      if (!excludedHeaders.includes(key.toLowerCase())) {
        responseHeaders[key] = value;
      }
    });

    const responseBody = await supabaseRes.text();

    return new NextResponse(responseBody, {
      status: supabaseRes.status,
      headers: responseHeaders,
    });
  } catch (err: any) {
    console.error('Supabase proxy error:', err);
    return new NextResponse(`Supabase proxy failed: ${err.message}\n${err.stack}`, { status: 500 });
  }
}

export async function GET(req: NextRequest, context: any) {
  try {
    const resolvedParams = await (context?.params || {});
    const path = resolvedParams.path || [];
    return await proxyToSupabase(req, path);
  } catch (e: any) {
    return new NextResponse(`GET handler crashed: ${e.message}\n${e.stack}`, { status: 500 });
  }
}

export async function POST(req: NextRequest, context: any) {
  try {
    const resolvedParams = await (context?.params || {});
    const path = resolvedParams.path || [];
    return await proxyToSupabase(req, path);
  } catch (e: any) {
    return new NextResponse(`POST handler crashed: ${e.message}\n${e.stack}`, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: any) {
  try {
    const resolvedParams = await (context?.params || {});
    const path = resolvedParams.path || [];
    return await proxyToSupabase(req, path);
  } catch (e: any) {
    return new NextResponse(`PATCH handler crashed: ${e.message}\n${e.stack}`, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: any) {
  try {
    const resolvedParams = await (context?.params || {});
    const path = resolvedParams.path || [];
    return await proxyToSupabase(req, path);
  } catch (e: any) {
    return new NextResponse(`DELETE handler crashed: ${e.message}\n${e.stack}`, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: any) {
  try {
    const resolvedParams = await (context?.params || {});
    const path = resolvedParams.path || [];
    return await proxyToSupabase(req, path);
  } catch (e: any) {
    return new NextResponse(`PUT handler crashed: ${e.message}\n${e.stack}`, { status: 500 });
  }
}
