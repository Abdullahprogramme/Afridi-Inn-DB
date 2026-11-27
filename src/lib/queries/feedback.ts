import pool from '@/lib/db/pool';
import type { CustomerFeedback } from '@/types';

/**
 * Screen: Customer Feedback (/feedback/[token])
 * Purpose: Look up an order by its tracking_token to verify it exists, is COMPLETED, and get its customer_id
 * CRUD: Read
 * Tables: customer_order
 */
export async function getOrderForFeedbackByToken(
  token: string
): Promise<{ order_id: number; customer_id: number | null; order_status: string } | null> {
  const result = await pool.query<{
    order_id: number;
    customer_id: number | null;
    order_status: string;
  }>(
    `SELECT order_id, customer_id, order_status
     FROM customer_order
     WHERE tracking_token = $1`,
    [token]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Customer Feedback (/feedback/[token])
 * Purpose: Insert customer feedback (proposed extension; 1-5 rating + optional comment)
 * CRUD: Create
 * Tables: customer_feedback
 */
export async function createFeedback(data: {
  customer_id: number;
  order_id: number;
  rating: number;
  comments?: string | null;
}): Promise<CustomerFeedback> {
  const result = await pool.query<CustomerFeedback>(
    `INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
     VALUES ($1, $2, $3, $4)
     RETURNING feedback_id, customer_id, order_id, rating, comments, submitted_at`,
    [data.customer_id, data.order_id, data.rating, data.comments ?? null]
  );
  return result.rows[0];
}

/**
 * Screen: Sales Report & Feedback (/staff/reports)
 * Purpose: Fetch feedback summary (average rating, total reviews) and recent feedback rows scoped by branch
 * CRUD: Read
 * Tables: customer_feedback, customer_order, customer
 */
export async function getFeedback(branchId?: number): Promise<{
  summary: { average_rating: number; total_reviews: number };
  feedback: (CustomerFeedback & { bill_number?: string; customer_name?: string })[];
}> {
  const whereClause = branchId !== undefined ? `WHERE co.branch_id = $1` : '';
  const params = branchId !== undefined ? [branchId] : [];

  const summaryRes = await pool.query<{ average_rating: string | null; total_reviews: string }>(
    `SELECT ROUND(AVG(cf.rating)::NUMERIC, 2) AS average_rating,
            COUNT(cf.feedback_id) AS total_reviews
     FROM customer_feedback cf
     LEFT JOIN customer_order co ON co.order_id = cf.order_id
     ${whereClause}`,
    params
  );

  const listRes = await pool.query<
    CustomerFeedback & { bill_number?: string; customer_name?: string }
  >(
    `SELECT cf.feedback_id, cf.customer_id, cf.order_id, cf.rating, cf.comments, cf.submitted_at,
            co.bill_number, c.customer_name
     FROM customer_feedback cf
     LEFT JOIN customer_order co ON co.order_id = cf.order_id
     LEFT JOIN customer c ON c.customer_id = cf.customer_id
     ${whereClause}
     ORDER BY cf.submitted_at DESC
     LIMIT 100`,
    params
  );

  const s = summaryRes.rows[0];
  return {
    summary: {
      average_rating: s?.average_rating ? parseFloat(s.average_rating) : 0,
      total_reviews: s?.total_reviews ? parseInt(s.total_reviews, 10) : 0,
    },
    feedback: listRes.rows,
  };
}
