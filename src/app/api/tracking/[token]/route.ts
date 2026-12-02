import { NextResponse } from 'next/server';
import { trackingTokenSchema } from '@/lib/validators/orders';
import { getPublicOrderTracking } from '@/lib/queries/orders';
import { handleOrderRouteError } from '@/lib/api/order-http';

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token: rawToken } = await context.params;
    const token = trackingTokenSchema.parse(rawToken);

    const payload = await getPublicOrderTracking(token);
    if (!payload) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'No order found for this tracking token.',
      });
    }

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}