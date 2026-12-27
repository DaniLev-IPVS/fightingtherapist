/** The parts of web-push we use; version 4 ships without types. */
declare module "web-push" {
  type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
  type Options = {
    vapidDetails: { subject: string; publicKey: string; privateKey: string };
    TTL?: number;
    urgency?: "very-low" | "low" | "normal" | "high";
    timeout?: number;
  };
  export function sendNotification(to: Subscription, payload: string, options: Options): Promise<{ statusCode: number }>;
}
