import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ydupvcyahyjdvfxxwiti.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Read request body as arrayBuffer
    const arrayBuffer = await req.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Detect magic bytes
    let ext = '.pdf';
    const headerHex = buffer.slice(0, 4).toString('hex').toLowerCase();
    if (headerHex === '25504446') {
      ext = '.pdf';
    } else if (headerHex === '504b0304') {
      ext = '.docx';
    } else {
      const headerContentType = req.headers.get('content-type') || '';
      ext = headerContentType.includes('word') || headerContentType.includes('docx') ? '.docx' : '.pdf';
    }
    const contentType = ext === '.docx' 
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' 
      : 'application/pdf';
    const filename = `resume_${Date.now()}${ext}`;
    
    // Save locally in scratch/uploads/ for backend fast access
    const scratchDir = path.join(process.cwd(), '..', 'scratch', 'uploads');
    if (!fs.existsSync(scratchDir)) {
      fs.mkdirSync(scratchDir, { recursive: true });
    }
    const localPath = path.join(scratchDir, filename);
    fs.writeFileSync(localPath, buffer);
    console.log('[UPLOAD] Saved file locally to:', localPath);
    
    // Upload to Supabase Storage resumes bucket
    const targetUrl = `${SUPABASE_URL}/storage/v1/object/resumes/${filename}`;
    try {
      const sbRes = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': contentType || 'application/octet-stream',
        },
        body: buffer,
      });
      
      if (!sbRes.ok) {
        const errText = await sbRes.text().catch(() => '');
        console.error('[UPLOAD] Supabase storage upload failed:', sbRes.status, errText);
      } else {
        console.log('[UPLOAD] Uploaded file to Supabase storage:', filename);
      }
    } catch (sbErr) {
      console.error('[UPLOAD] Supabase storage upload connection error:', sbErr);
    }
    
    return NextResponse.json({ storageId: filename });
  } catch (err: any) {
    console.error('[UPLOAD] Upload route error:', err);
    return NextResponse.json({ error: 'Upload failed', message: err.message }, { status: 500 });
  }
}
