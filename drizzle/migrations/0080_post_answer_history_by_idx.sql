CREATE INDEX IF NOT EXISTS post_answer_history_by_idx
  ON public.post_answer_history (by_id)
  WHERE by_id IS NOT NULL;