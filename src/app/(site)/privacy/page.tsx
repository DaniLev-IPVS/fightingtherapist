import type { Metadata } from "next";
import { site } from "@/content/site";
import { ConsentControl } from "@/components/analytics";
import { Container } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy policy",
  robots: { index: false },
};

// DRAFT: plain-language summary written for the rebuild. Have it reviewed before launch.
export default function PrivacyPage() {
  return (
    <section className="bg-paper pb-24 pt-36 sm:pt-44">
      <Container className="max-w-[760px]">
        <h1 className="display text-[56px] text-charcoal">Privacy policy</h1>
        <div className="mt-8 flex flex-col gap-5 text-[17px] text-steel [&_h2]:mt-6 [&_h2]:text-[28px] [&_h2]:text-charcoal">
          <p>This page explains what {site.name} collects when you use this site and how it is used.</p>
          <h2 className="display">What we collect</h2>
          <p>
            When you send a form, we collect what you enter: your name, email, phone number if you give it, your goal, your
            message and your answers to any questions on the form, which can include details about an injury or your health. We also record how you found the site, such as the link or campaign you came from and the page
            you sent the form on.
          </p>
          <h2 className="display">How we use it</h2>
          <p>
            We use it to reply to you, to coach you if you become a client, and to understand which channels bring people
            to the site. We don&apos;t sell your information.
          </p>
          <h2 className="display">Cookies and visit statistics</h2>
          <p>
            If you accept, we use a service called PostHog to see how people find and use this site: the pages you open,
            what you click, the link or campaign that brought you, your approximate location, and your device and browser. On pages without a
            form, it can also record how you move around the page. It sets cookies to recognize your browser on later
            visits. What you write in a form is never sent to PostHog. The data is stored in the United States.
          </p>
          <p>If you decline, PostHog doesn&apos;t load and nothing is sent to it. The site works the same either way.</p>
          <p>
            Whatever you choose, we count how many times the links we share are opened. That is only a total per link and
            day. It doesn&apos;t include anything about you or your device.
          </p>
          <ConsentControl />
          <h2 className="display">Your choices</h2>
          <p>
            To see, correct or delete what we hold about you, email{" "}
            <a href={`mailto:${site.email}`} className="text-blue underline">{site.email}</a>.
          </p>
        </div>
      </Container>
    </section>
  );
}
