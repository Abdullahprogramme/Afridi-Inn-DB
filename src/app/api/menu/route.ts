import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { dbErrorResponse } from '@/lib/db/errors';
import { getFullMenu } from '@/lib/queries/menu';

export async function GET(request: NextRequest) {
  try {
    const includeInactiveParam = request.nextUrl.searchParams.get('includeInactive') === 'true';
    let includeInactive = false;

    if (includeInactiveParam) {
      const session = await getSession();
      if (session?.role === 'OWNER') {
        includeInactive = true;
      }
    }

    const menu = await getFullMenu(includeInactive);
    return NextResponse.json(menu);
  } catch (error) {
    return dbErrorResponse(error);
  }
}
