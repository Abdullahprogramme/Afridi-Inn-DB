import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import { createSizeSchema, updateSizeSchema } from '@/lib/validators/menu';
import { createMenuItemSize, updateMenuItemSize } from '@/lib/queries/menu';

export async function POST(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = createSizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const size = await createMenuItemSize(parsed.data);
    return NextResponse.json({ size }, { status: 201 });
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
    const parsed = updateSizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { size_id, ...updates } = parsed.data;
    const size = await updateMenuItemSize(size_id, updates);
    if (!size) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Menu item size not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ size });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
