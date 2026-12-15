import { z } from "zod";

export const MESSAGE_MAX_LENGTH = 4000;

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Écrivez un message.")
    .max(MESSAGE_MAX_LENGTH, `Le message ne peut pas dépasser ${MESSAGE_MAX_LENGTH} caractères.`),
});
export type SendMessageInput = z.input<typeof sendMessageSchema>;

export const messagesQuerySchema = z.object({
  before: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
