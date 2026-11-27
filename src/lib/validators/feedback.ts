import { z } from 'zod';

export const createFeedbackSchema = z.object({
  tracking_token: z.string().length(32, 'Tracking token must be 32 characters.'),
  rating: z.number().int().min(1, 'Rating must be at least 1.').max(5, 'Rating must be at most 5.'),
  comments: z.string().max(500).optional().nullable(),
});

