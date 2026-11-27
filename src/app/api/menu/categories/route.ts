import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import { createCategorySchema, updateCategorySchema } from '@/lib/validators/menu';
import { getCategories, createCategory, updateCategory } from '@/lib/queries/menu';

export async function GET() {
  try {
    const categories = await getCategories(true);
    return NextResponse.json(categories);
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const category = await createCategory(parsed.data);
    return NextResponse.json({ category }, { status: 201 });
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
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { category_id, ...updates } = parsed.data;
    const category = await updateCategory(category_id, updates);
    if (!category) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Category not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ category });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
