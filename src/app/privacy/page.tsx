import { ContactLine, LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy Policy · Zilzal Off Road", description: "How the Zilzal Off Road project dashboard handles information." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="1 December 2026">
      <p>
        The Zilzal Off Road dashboard is a private tool the organising team uses to plan the event: tasks, schedule, meetings, and shared documents. Only people the organisers have invited can use it. This page explains what information it handles and why.
      </p>

      <section className="space-y-2">
        <h2>Information we handle</h2>
        <ul>
          <li><strong>Your Google account basics.</strong> When you sign in with Google we receive your name, email address and profile picture. We use your email to check you were invited, and your name and picture to show who did what.</li>
          <li><strong>What you and your team add.</strong> Tasks, schedule items, meeting agendas, minutes, decisions and action items, and your choice of light or dark theme.</li>
          <li><strong>An activity record.</strong> A short log of changes (for example &ldquo;moved a task&rdquo;) with the name of the person who made them. Only admins can read it.</li>
          <li><strong>Google Drive access, only if an admin connects it.</strong> Documents are shown from one Google Drive folder the organisers chose. See &ldquo;Google Drive&rdquo; below.</li>
        </ul>
        <p>We do not collect anything for advertising, and the dashboard has no analytics or tracking tools.</p>
      </section>

      <section className="space-y-2">
        <h2>Google Drive</h2>
        <p>
          An admin can connect the dashboard to one shared Google Drive folder. The dashboard then lets the team browse, upload, download, rename and delete files <strong>inside that folder only</strong>. It refuses to touch anything else in the connected Google account. The files stay in Google Drive. Deleting a file from the dashboard moves it to the Drive trash.
        </p>
        <p>
          To stay connected, the dashboard keeps an access token for the connected account. It is stored encrypted, and the key is held only on the hosting server. An admin can disconnect Drive at any time from the Documents page, which also revokes the token. You can also remove the dashboard under &ldquo;Third-party apps &amp; services&rdquo; in your Google Account settings.
        </p>
        <p>
          The dashboard&apos;s use and transfer of information received from Google APIs adheres to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements. Information from Google is used only to provide the features described here. It is not sold, not used for advertising, not used to train AI models, and not shared with anyone else except the hosting services below, which process it on our behalf.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Where information is kept</h2>
        <ul>
          <li><strong>Supabase</strong> hosts the database (in India) and handles sign-in.</li>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>Google</strong> provides sign-in and, if connected, Google Drive.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Cookies</h2>
        <p>The dashboard uses only the cookies it needs: one to keep you signed in, and one to remember your light or dark theme. There are no advertising or tracking cookies.</p>
      </section>

      <section className="space-y-2">
        <h2>How long we keep it, and your choices</h2>
        <ul>
          <li>Information stays for as long as the event is being organised. Admins can delete items at any time.</li>
          <li>If you leave the team, an admin removes you from the Team page and you lose access straight away.</li>
          <li>You can ask for your information to be deleted or for a copy of it. <ContactLine /></li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Who it is for</h2>
        <p>The dashboard is for adult members of the event organising team. It is not directed at children.</p>
      </section>

      <section className="space-y-2">
        <h2>Changes and contact</h2>
        <p>If this policy changes we will update the date at the top. Questions about it? <ContactLine /></p>
      </section>
    </LegalPage>
  );
}
