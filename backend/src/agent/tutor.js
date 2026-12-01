import { z } from 'zod';
import { getSupabaseClient } from '../config/supabase.js';
import { invokeToolWithRetry } from '../tools/index.js';
import { generateStructuredJson } from './gemini.js';

const tutorAnswerSchema = z.object({
  topic_title: z.string().min(2).max(160),
  short_answer: z.string().min(10),
  detailed_explanation_markdown: z.string().min(20),
  key_takeaways: z.array(z.string()).min(2).max(6),
  practice_quiz: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).min(2).max(4),
        correct_index: z.number().int().min(0).max(3),
        explanation: z.string().nullish().transform((v) => v || '')
      })
    )
    .default([]),
  verified_sources: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
        relevance_note: z.string().nullish().transform((v) => v || 'Verified web source')
      })
    )
    .default([]),
  follow_up_questions: z.array(z.string()).default([])
});

async function createTutorRunRecord(supabase, userId, question) {
  const tryInsert = async (mode) =>
    supabase
      .from('task_runs')
      .insert({
        user_id: userId,
        mode,
        goal_text: `[AI Tutor] ${question}`,
        status: 'running'
      })
      .select()
      .single();

  const first = await tryInsert('tutor');
  if (!first.error) return first.data;

  // Backwards-compatible fallback if Supabase task_runs_mode_check hasn't been migrated yet
  if (first.error.code === '23514') {
    const fallback = await tryInsert('research');
    if (fallback.error) throw fallback.error;
    return fallback.data;
  }

  throw first.error;
}

/**
 * Answers a learning question by searching authoritative web sources, fetching source pages,
 * and synthesizing a grounded explanation, quiz, and clickable source list.
 */
export async function answerTutorQuestion({ question, level = 'beginner', userId }) {
  const supabase = getSupabaseClient();
  const run = await createTutorRunRecord(supabase, userId, question);
  const traces = [];

  const logTrace = async (eventType, payload, stepId = null) => {
    const { data } = await supabase
      .from('trace_events')
      .insert({ run_id: run.id, step_id: stepId, event_type: eventType, payload })
      .select()
      .single();
    if (data) traces.push(data);
  };

  try {
    // Step 1: Search reliable educational / documentation sources
    await logTrace('tool_call', {
      step_title: 'Search verified web sources',
      tool_name: 'web_search',
      args: { query: question, max_results: 4 }
    });

    let searchRes = await invokeToolWithRetry(
      'web_search',
      { query: question, max_results: 4 },
      { userId, runId: run.id },
      1
    );

    if (!searchRes.ok || !searchRes.data?.results?.length) {
      // Broaden query once as automatic recovery
      const broaderQuery = question
        .replace(/[?!.,]/g, ' ')
        .replace(/\b(what|is|are|how|does|do|why|explain|please|tell|me|about)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (broaderQuery && broaderQuery !== question) {
        await logTrace('replan', {
          diagnosis: 'Initial tutor query returned 0 results; broadening keywords.',
          broader_query: broaderQuery
        });
        searchRes = await invokeToolWithRetry(
          'web_search',
          { query: broaderQuery, max_results: 4 },
          { userId, runId: run.id },
          1
        );
      }
    }

    await logTrace('observation', {
      tool_name: 'web_search',
      ok: searchRes.ok,
      duration_ms: searchRes.durationMs,
      data: searchRes.data
    });

    const searchResults = searchRes.data?.results || [];

    // Step 2: Fetch top 2 authoritative pages in parallel for faster grounding
    const candidates = searchResults.slice(0, 2);
    for (const candidate of candidates) {
      await logTrace('tool_call', {
        step_title: `Read source: ${candidate.title}`,
        tool_name: 'fetch_webpage',
        args: { url: candidate.url }
      });
    }

    const pageResults = await Promise.all(
      candidates.map((candidate) =>
        invokeToolWithRetry(
          'fetch_webpage',
          { url: candidate.url },
          { userId, runId: run.id },
          0
        )
      )
    );

    const fetchedPages = [];
    for (const pageRes of pageResults) {
      await logTrace('observation', {
        tool_name: 'fetch_webpage',
        ok: pageRes.ok,
        duration_ms: pageRes.durationMs,
        data: pageRes.ok
          ? { title: pageRes.data.title, url: pageRes.data.url, word_count: pageRes.data.word_count }
          : { error: pageRes.replanReason }
      });

      if (pageRes.ok && pageRes.data) {
        fetchedPages.push(pageRes.data);
      }
    }

    // Step 3: Grounded Gemini tutor synthesis
    const systemInstruction = `You are an accurate, patient AI Tutor inside TaskFlow AI.
The learner's selected level is: ${level}.

Your job:
1. Answer the user's question accurately, grounded FIRST in the fetched web pages and search snippets provided below.
2. Explain clearly at the "${level}" level using plain language, real-world analogies or code examples where helpful.
3. Never invent fake URLs. Only put real URLs from "Search Results" or "Fetched Pages" into "verified_sources".
4. Include 2-3 short multiple-choice self-check questions in "practice_quiz" so the user can test their understanding.
5. Suggest 2-3 natural follow-up questions the learner might ask next.

Return strictly JSON:
{
  "topic_title": string,
  "short_answer": string (2-3 crisp sentences directly answering the question),
  "detailed_explanation_markdown": string (well-structured markdown with headings, examples, and step-by-step clarity),
  "key_takeaways": string[],
  "practice_quiz": [{ "question": string, "options": string[], "correct_index": number, "explanation": string }],
  "verified_sources": [{ "title": string, "url": string, "relevance_note": string }],
  "follow_up_questions": string[]
}`;

    const prompt = `User Question: ${question}

Search Results:
${JSON.stringify(searchResults, null, 2)}

Fetched Page Contents:
${JSON.stringify(fetchedPages, null, 2)}`;

    const answer = await generateStructuredJson({
      systemInstruction,
      prompt,
      schema: tutorAnswerSchema
    });

    // Ensure every returned source URL comes from actual fetched/search results
    const validUrls = new Set([
      ...searchResults.map((r) => r.url),
      ...fetchedPages.map((p) => p.url)
    ]);
    answer.verified_sources = answer.verified_sources.filter((s) => validUrls.has(s.url));
    if (answer.verified_sources.length === 0 && searchResults.length > 0) {
      answer.verified_sources = searchResults.slice(0, 3).map((r) => ({
        title: r.title,
        url: r.url,
        relevance_note: r.snippet.slice(0, 120)
      }));
    }

    const summaryJson = {
      headline: answer.topic_title,
      done_by_agent: [
        `Searched ${searchResults.length} web source(s) for "${question}"`,
        `Read ${fetchedPages.length} full source page(s) to verify accuracy`,
        `Generated ${level}-level explanation, ${answer.practice_quiz.length} practice quiz question(s), and citations`
      ],
      needs_user_attention: [],
      final_output_markdown: answer.detailed_explanation_markdown,
      tutor_response: answer
    };

    await supabase
      .from('task_runs')
      .update({
        status: 'completed',
        summary_json: summaryJson,
        updated_at: new Date().toISOString()
      })
      .eq('id', run.id);

    await logTrace('summary', {
      topic_title: answer.topic_title,
      sources_count: answer.verified_sources.length,
      quiz_count: answer.practice_quiz.length
    });

    return { run_id: run.id, answer, traces };
  } catch (err) {
    await logTrace('error', { phase: 'tutor_ask', message: err.message });
    await supabase
      .from('task_runs')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', run.id);
    throw err;
  }
}
