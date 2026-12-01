import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { answerTutorQuestion } from '../agent/tutor.js';
import { getSupabaseClient } from '../config/supabase.js';

const router = express.Router();
router.use(requireAuth);

const askSchema = z.object({
  question: z.string().trim().min(3).max(800),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner')
});

const saveNotesSchema = z.object({
  run_id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(200),
  markdown_content: z.string().min(10)
});

router.post('/ask', aiLimiter, validateBody(askSchema), async (req, res, next) => {
  try {
    const result = await answerTutorQuestion({
      question: req.validatedBody.question,
      level: req.validatedBody.level,
      userId: req.user.id
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/save-notes', validateBody(saveNotesSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('saved_items')
      .insert({
        user_id: req.user.id,
        run_id: req.validatedBody.run_id || null,
        item_type: 'report',
        title: `[Study Notes] ${req.validatedBody.title}`,
        content_json: {
          markdown_content: req.validatedBody.markdown_content
        }
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json({ saved_item: data });
  } catch (err) {
    return next(err);
  }
});

export default router;
