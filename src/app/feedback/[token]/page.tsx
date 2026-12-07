'use client';

import React, { use, useRef, useState } from 'react';
import Link from 'next/link';
import { Star, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';

export default function CustomerFeedbackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [rating, setRating] = useState<number>(5);
  const [comments, setComments] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const ratingRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleRatingKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentRating: number
  ) => {
    let nextRating: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      nextRating = (currentRating % 5) + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      nextRating = ((currentRating + 3) % 5) + 1;
    } else if (event.key === 'Home') {
      nextRating = 1;
    } else if (event.key === 'End') {
      nextRating = 5;
    }

    if (nextRating !== null) {
      event.preventDefault();
      setRating(nextRating);
      ratingRefs.current[nextRating - 1]?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await apiClient.submitFeedback({
        tracking_token: token,
        rating,
        comments: comments.trim() || undefined,
      });
      setSubmitted(true);
      toast.success('Thank you! Your feedback has been received.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit feedback.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <Card className="p-8 space-y-4">
          <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-stone-900">Thank You!</h2>
          <p className="text-sm text-stone-600">
            We value your thoughts and appreciate you dining with Afridi Inn.
          </p>
          <div className="pt-2">
            <Link href="/">
              <Button size="sm">Return Home</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="p-6 space-y-6">
        <CardHeader className="text-center pb-2">
          <h1 className="text-xl font-extrabold text-[#1C1917]">Rate Your Dining Experience</h1>
          <p className="text-xs text-[#57534E] font-mono mt-1">
            Order Ref: {token.substring(0, 16)}...
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="text-center">
            <p
              id="feedback-rating-label"
              className="block text-xs font-semibold text-stone-700 mb-2"
            >
              Overall Rating
            </p>
            <div
              className="flex justify-center gap-2"
              role="radiogroup"
              aria-labelledby="feedback-rating-label"
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  ref={(element) => {
                    ratingRefs.current[star - 1] = element;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} star${star > 1 ? 's' : ''}`}
                  tabIndex={rating === star ? 0 : -1}
                  onClick={() => setRating(star)}
                  onKeyDown={(event) => handleRatingKeyDown(event, star)}
                  className="p-1 text-[#78716C] hover:text-[#A16207] focus:outline-none focus:ring-2 focus:ring-[#C2410C] rounded transition-colors"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rating ? 'text-[#A16207] fill-[#A16207]' : 'text-[#78716C]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-stone-600 mt-2">
              {rating === 5 && 'Outstanding!'}
              {rating === 4 && 'Very Good'}
              {rating === 3 && 'Average'}
              {rating === 2 && 'Disappointing'}
              {rating === 1 && 'Poor'}
            </p>
          </div>

          <div>
            <label
              htmlFor="feedback-comments"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Comments &amp; Suggestions (Optional, max 500 chars)
            </label>
            <textarea
              id="feedback-comments"
              maxLength={500}
              rows={4}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Tell us about the meat quality, taste, or service speed..."
              className="w-full rounded-md border border-[#D6CEC2] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
            />
            <span className="text-[11px] text-[#57534E] block text-right">
              {comments.length} / 500
            </span>
          </div>

          <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
            Submit Feedback
          </Button>
        </form>
      </Card>
    </div>
  );
}
