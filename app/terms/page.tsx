import type { Metadata } from "next";
import LegalLayout from "../LegalLayout";

export const metadata: Metadata = {
  title: "Terms of Service | Rewind AI",
  description: "Terms for using the Rewind AI website, private archive, and memory circles.",
};

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>These terms apply to the Rewind AI website and the features made available through it. Rewind AI is operated by Harshith Muthuluri (“Rewind,” “we,” or “us”). By using the service, you agree to these terms.</p>

      <h2>Using Rewind</h2>
      <p>You are responsible for the content you add and for using the service lawfully. Do not upload or share content you do not have permission to use, or use the service to harm, deceive, or violate another person’s rights.</p>

      <h2>Your memories and shared content</h2>
      <p>Your private archive and attachments are stored in Supabase under your account and are intended to be visible only to you. Content you add to a memory circle is hosted so that the circle’s members can access it. Share only with people you trust and only content you are entitled to share. When you first sign in, existing browser memories, including the built-in sample entries, are transferred to your account; a browser copy is removed only after its cloud save succeeds.</p>

      <h2>AI reconstruction</h2>
      <p>AI reconstruction is optional. It sends selected, opted-in story text to OpenAI; attachments are not included. Generated text is a draft and may be incomplete or inaccurate. Review it before relying on or sharing it.</p>

      <h2>Waitlist and availability</h2>
      <p>Joining the waitlist lets us contact you when Rewind is ready to launch and send occasional product updates. It does not guarantee access by a particular date or that a feature will be offered in its current form. You can ask us to delete your waitlist details by emailing <a href="mailto:info.rewindai@gmail.com">info.rewindai@gmail.com</a>.</p>

      <h2>Third-party services</h2>
      <p>Some features rely on providers such as Supabase and OpenAI. Attachments are stored in a private Supabase bucket and accessed through temporary links. Their services are subject to their own terms and availability. Rewind is not responsible for independent third-party services.</p>

      <h2>Changes and contact</h2>
      <p>We may update the service or these terms. Continued use after updated terms are published means you accept the revised terms. These terms are governed by the laws applicable in Karnataka, India, subject to mandatory applicable law.</p>
    </LegalLayout>
  );
}
