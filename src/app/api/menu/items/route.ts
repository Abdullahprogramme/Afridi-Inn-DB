import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import { createItemSchema, updateItemSchema } from '@/lib/validators/menu';
import { getMenuItems, createMenuItem, updateMenuItem } from '@/lib/queries/menu';

export async function GET() {
  try {
    const items = await getMenuItems();
    return NextResponse.json(items);
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = createItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const item = await createMenuItem(parsed.data);
    return NextResponse.json({ item }, { status: 201 });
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
    const parsed = updateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { menu_item_id, ...updates } = parsed.data;
    const item = await updateMenuItem(menu_item_id, updates);
    if (!item) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Menu item not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
