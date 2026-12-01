import nodemailer from 'nodemailer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getSupabaseClient } from '../config/supabase.js';

export const commitActionInputSchema = z.object({
  action_type: z.enum(['save_event_plan', 'save_report', 'save_schedule', 'send_email']),
  title: z.string().trim().min(2).max(200),
  markdown_content: z.string().optional(),
  event_details: z.record(z.string(), z.any()).optional(),
  schedule_blocks: z
    .array(
      z.object({
        title: z.string().min(1),
        start_time: z.string().datetime(),
        end_time: z.string().datetime(),
        notes: z.string().optional()
      })
    )
    .optional(),
  email: z
    .object({
      recipients: z.array(z.string().email()).min(1),
      subject: z.string().min(2),
      body: z.string().min(5)
    })
    .optional()
});

async function deliverEmailIfConfigured(emailPayload) {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return {
      delivered_via: 'supabase_outbox',
      note: 'SMTP not configured; invite queued and recorded in saved_items (email_outbox).'
    };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPass }
  });

  const info = await transporter.sendMail({
    from: env.smtpFrom || env.smtpUser,
    to: emailPayload.recipients.join(', '),
    subject: emailPayload.subject,
    text: emailPayload.body
  });

  return {
    delivered_via: 'smtp',
    message_id: info.messageId
  };
}

export async function runCommitOrSendActionTool(rawInput, context) {
  const input = commitActionInputSchema.parse(rawInput);
  const supabase = getSupabaseClient();

  if (input.action_type === 'save_schedule') {
    const blocks = input.schedule_blocks || [];
    if (blocks.length === 0) {
      return {
        ok: false,
        replanReason: 'save_schedule was called with 0 schedule_blocks. Generate valid time blocks first.',
        data: null
      };
    }

    const rows = blocks.map((b) => ({
      user_id: context.userId,
      run_id: context.runId,
      item_type: 'schedule_block',
      title: b.title,
      start_time: b.start_time,
      end_time: b.end_time,
      content_json: { notes: b.notes || '', source_goal: input.title }
    }));

    const { data, error } = await supabase.from('saved_items').insert(rows).select();
    if (error) throw error;

    return {
      ok: true,
      replanReason: null,
      data: { saved_count: data.length, item_type: 'schedule_block', items: data }
    };
  }

  if (input.action_type === 'send_email') {
    if (!input.email) {
      return {
        ok: false,
        replanReason: 'send_email requires recipients, subject, and body.',
        data: null
      };
    }

    const delivery = await deliverEmailIfConfigured(input.email);
    const { data, error } = await supabase
      .from('saved_items')
      .insert({
        user_id: context.userId,
        run_id: context.runId,
        item_type: 'email_outbox',
        title: input.email.subject,
        content_json: { ...input.email, ...delivery }
      })
      .select()
      .single();

    if (error) throw error;
    return {
      ok: true,
      replanReason: null,
      data: { item_type: 'email_outbox', delivery, saved_item: data }
    };
  }

  const itemType = input.action_type === 'save_report' ? 'report' : 'event_plan';
  const { data, error } = await supabase
    .from('saved_items')
    .insert({
      user_id: context.userId,
      run_id: context.runId,
      item_type: itemType,
      title: input.title,
      content_json: {
        markdown_content: input.markdown_content || '',
        event_details: input.event_details || {}
      }
    })
    .select()
    .single();

  if (error) throw error;

  return {
    ok: true,
    replanReason: null,
    data: { item_type: itemType, saved_item: data }
  };
}
