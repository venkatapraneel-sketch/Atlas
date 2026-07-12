import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const text = await req.text();
    return NextResponse.json({ success: true, text });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message });
  }
}
