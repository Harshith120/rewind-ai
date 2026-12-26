import type { Metadata } from "next";
import LegalLayout from "../LegalLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | Rewind AI",
  description: "How Rewind AI handles waitlist details, private memories, and shared-circle content.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>Rewind AI is operated by Harshith Muthuluri (“Rewind,” “we,” or “us”). This policy explains what information is used by the Rewind website and the features described here.</p>

      <h2>Information you choose to provide</h2>
      <ul>
        <li><strong>Waitlist:</strong> your name and email address. We use these details to let you know when Rewind is ready to launch and to send occasional product updates. You may ask us to delete your waitlist entry at any time.</li>
        <li><strong>Private archive:</strong> memory titles, stories, dates, people, places, file details, and attachments you add. These are stored in Supabase under your account and protected so only you can access your private memories.</li>
        <li><strong>Memory circles:</strong> account email, circle and event details, perspectives, invitations, and any attachments you choose to share. Circle content is hosted by Supabase and is available to members of that circle.</li>
        <li><strong>AI reconstruction:</strong> when a contributor has opted in and a circle member chooses reconstruction, the selected story text is sent to OpenAI to produce a draft. Attachments are not sent for reconstruction.</li>
      </ul>

      <h2>Private archive and attachments</h2>
      <p>Private archive records and attachments are stored in Supabase and linked to your authenticated account. Row-level access policies restrict your private archive to you; private attachment links are temporary. When you first sign in, existing browser archive entries, including the built-in sample memories, are moved to your account one at a time. A browser copy is removed only after its cloud save succeeds; copies that fail to sync are kept so they can be retried. The particle preview does not save or upload preview photos.</p>

      <h2>Service providers and sharing</h2>
      <p>Supabase provides authentication, database, and storage services for memory circles. OpenAI processes only the opted-in, selected text described above. These providers handle information under their own privacy terms. We do not make private-archive memories available to circle members unless you choose to share content in a circle.</p>

      <h2>Retention and your choices</h2>
      <p>Waitlist details are kept until you ask us to delete them. Circle content remains available to the circle until it is removed or the circle is otherwise managed. Private archive records and files remain in Supabase until you delete them or delete your account. Account deletion removes private archive records and attachments along with eligible shared-circle account data; circle owners must resolve their circles first. To request deletion of waitlist information or ask a privacy question, email <a href="mailto:info.rewindai@gmail.com">info.rewindai@gmail.com</a>.</p>

      <h2>Updates to this policy</h2>
      <p>We may update this policy when the product or its data practices change. The updated date at the top indicates when the current version was published.</p>
    </LegalLayout>
  );
}
