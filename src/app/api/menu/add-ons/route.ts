import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import { createAddOnSchema, updateAddOnSchema } from '@/lib/validators/menu';
import { getAddOns, createAddOn, updateAddOn } from '@/lib/queries/menu';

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

    const addOns = await getAddOns(includeInactive);
    return NextResponse.json(addOns);
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = createAddOnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const add_on = await createAddOn(parsed.data);
    return NextResponse.json({ add_on }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = updateAddOnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { add_on_id, ...updates } = parsed.data;
    const add_on = await updateAddOn(add_on_id, updates);
    if (!add_on) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Add-on not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ add_on });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
