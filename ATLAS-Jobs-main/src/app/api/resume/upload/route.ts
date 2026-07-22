import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const arrayBuffer = await req.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Generate UUID-like unique filename
    const uuid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    // Path to scratch/uploads directory in parent workspace (shared with python backend)
    const uploadDir = path.join(process.cwd(), '..', 'scratch', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    const filePath = path.join(uploadDir, uuid);
    fs.writeFileSync(filePath, buffer);
    
    console.log(`Saved uploaded resume to local filesystem: ${filePath}`);
    
    return NextResponse.json({ storageId: uuid });
  } catch (err: any) {
    console.error('Local upload API error:', err);
    return NextResponse.json({ error: err.message || 'Upload failed' }, { status: 500 });
  }
}
