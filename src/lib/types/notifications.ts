import { z } from "zod";

export const notificationPermissionStates = [
  "unsupported",
  "default",
  "granted",
  "denied",
  "subscribed",
  "unsubscribed",
] as const;

export type NotificationPermissionState = (typeof notificationPermissionStates)[number];

export const pushSubscriptionPayloadSchema = z
  .object({
    endpoint: z.string().url(),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
    userAgent: z.string().trim().max(512).optional(),
    deviceLabel: z.string().trim().max(120).optional(),
  })
  .strict();

export type PushSubscriptionPayload = z.infer<typeof pushSubscriptionPayloadSchema>;

export const unsubscribePushSubscriptionSchema = z
  .object({
    endpoint: z.string().url(),
  })
  .strict();

const notificationDataSchema = z.record(z.string(), z.unknown());

export const pushNotificationPayloadSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(280),
    icon: z.string().min(1).max(2048).optional(),
    badge: z.string().min(1).max(2048).optional(),
    url: z.string().min(1).max(2048).optional(),
    tag: z.string().trim().min(1).max(120).optional(),
    type: z.string().trim().min(1).max(120).optional(),
    data: notificationDataSchema.optional(),
  })
  .strict();

export type PushNotificationPayload = z.infer<typeof pushNotificationPayloadSchema>;

export const sendNotificationRequestSchema = z
  .object({
    userIds: z.array(z.string().trim().min(1)).max(100).optional(),
    roleIds: z.array(z.string().trim().min(1)).max(30).optional(),
    notification: pushNotificationPayloadSchema.extend({
      type: z.string().trim().min(1).max(120),
    }),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.userIds?.length && !value.roleIds?.length) {
      context.addIssue({
        code: "custom",
        message: "Provide at least one userId or roleId target.",
        path: ["userIds"],
      });
    }
  });

export type SendNotificationRequest = z.infer<typeof sendNotificationRequestSchema>;

export interface SendNotificationResponse {
  success: true;
  targetedUsers: number;
  subscriptions: number;
  sent: number;
  failed: number;
  deactivated: number;
  skipped: number;
}
