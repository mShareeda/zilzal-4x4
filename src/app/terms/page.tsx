import { ContactLine, LegalPage } from "@/components/legal-page";

export const metadata = { title: "Terms of Service · Zilzal Off Road", description: "Terms for using the Zilzal Off Road project dashboard." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="1 December 2026">
      <p>
        These terms cover your use of the Zilzal Off Road project dashboard (&ldquo;the dashboard&rdquo;), a private planning tool for the event&apos;s organising team. By signing in you agree to them.
      </p>

      <section className="space-y-2">
        <h2>Who may use it</h2>
        <p>Only people the organisers have invited. Sign in with the Google account you were invited with, and don&apos;t share your access. Your role (admin, editor or viewer) decides what you can change, and the organisers may change or remove your access at any time.</p>
      </section>

      <section className="space-y-2">
        <h2>Using it properly</h2>
        <ul>
          <li>Use the dashboard only for organising the event.</li>
          <li>Don&apos;t add anything unlawful, or anything that infringes someone else&apos;s rights, and don&apos;t upload malware.</li>
          <li>Don&apos;t try to get around the access rules, reach information you aren&apos;t meant to see, or disrupt the service.</li>
          <li>You are responsible for what you add. Keep personal details of other people to what the event needs.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Your content</h2>
        <p>Tasks, minutes, files and other content stay yours (or the organisers&apos;). You allow the dashboard to store and show them to the team for the purpose of running the event. Deleting a document from the dashboard moves it to the Google Drive trash.</p>
      </section>

      <section className="space-y-2">
        <h2>No guarantees</h2>
        <p>The dashboard is provided as it is, without promises that it will always be available or free of errors. Keep your own copies of anything critical. To the extent the law allows, the organisers are not liable for losses from using it.</p>
      </section>

      <section className="space-y-2">
        <h2>Privacy</h2>
        <p>How information is handled is explained in the <a href="/privacy">Privacy Policy</a>.</p>
      </section>

      <section className="space-y-2">
        <h2>Changes and contact</h2>
        <p>We may update these terms and will change the date above when we do. Questions? <ContactLine /></p>
      </section>
    </LegalPage>
  );
}
