import { alertSetup } from "@/lib/alerts";
import { AlertContacts, PhoneAlerts } from "@/components/admin/lead-alerts";
import { Card, GymPage, PageHeader } from "@/components/admin/ui";

export const metadata = { title: "Alerts" };

export default async function AlertsPage() {
  const { contacts, emailReady, smsReady, pushKey } = await alertSetup();
  return (
    <GymPage>
      <PageHeader dark title="Alerts" intro="Who gets told as soon as someone fills a form." />
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Card className="flex flex-col gap-3 rounded-[14px]">
          <h2 className="text-[18px] font-bold">Emails</h2>
          <AlertContacts kind="email" contacts={contacts.filter((c) => c.kind === "email")} ready={emailReady} />
        </Card>
        <Card className="flex flex-col gap-3 rounded-[14px]">
          <h2 className="text-[18px] font-bold">Text messages</h2>
          <AlertContacts kind="sms" contacts={contacts.filter((c) => c.kind === "sms")} ready={smsReady} />
        </Card>
        <Card className="flex flex-col gap-3 rounded-[14px]">
          <h2 className="text-[18px] font-bold">Notifications on this device</h2>
          <PhoneAlerts pushKey={pushKey} />
        </Card>
      </div>
    </GymPage>
  );
}
