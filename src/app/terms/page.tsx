import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service and Privacy Policy — Captain G's",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link href="/" className="font-serif-warm text-2xl font-bold text-primary-warm">CAPTAIN G&apos;S</Link>
      <p className="mt-8 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-primary-warm">This is a plain-language summary of how Captain G&apos;s handles an account. It is not a long legal contract.</p>
      <h1 className="mt-6 font-serif-warm text-4xl font-bold text-primary-warm">Terms of Service and Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-warm">Effective December 2026</p>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">What we collect</h2>
        <p>When you create an account we collect your email and a password. The password is stored hashed, which means we do not keep the password you typed.</p>
        <p>When you send an order, the name you type goes on that order&apos;s ticket. The crew sees that name on the ticket while they make the order. We do not save that name on your account.</p>
        <p>We keep your order history and your points tied to your 8-digit customer ID. We do not collect a phone number for customers.</p>
      </section>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">What we use it for</h2>
        <p>We use your email and password so you can log in. We use the order so the truck can prepare it and hand it off. We use your customer ID to award and redeem points, and to track sales and inventory for the truck.</p>
        <p>We don&apos;t sell your data.</p>
      </section>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">Points</h2>
        <div className="flex gap-2" aria-hidden>
          <img src="/tokens/token-1.webp" alt="" width={64} height={64} loading="lazy" className="h-14 w-14" />
          <img src="/tokens/token-5.webp" alt="" width={64} height={64} loading="lazy" className="h-14 w-14" />
          <img src="/tokens/token-10.webp" alt="" width={64} height={64} loading="lazy" className="h-14 w-14" />
          <img src="/tokens/token-50.webp" alt="" width={64} height={64} loading="lazy" className="h-14 w-14" />
        </div>
        <p>Points are earned and used only at the truck, when you show your code. They have no cash value. You can&apos;t spend them online. The truck may change or end the points program.</p>
      </section>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">Your account</h2>
        <p>Your account is the email, password, and customer ID that let you send a pickup order and see your points. The crew uses the customer ID at the window. They do not need your email to hand you the food.</p>
      </section>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">When you delete your account</h2>
        <p>Your name, email, and login are erased. That includes the password hash and any sign-in session. Order and points records stay attached to your anonymous ID number for the truck&apos;s records. Your points are forfeited. The ID can&apos;t be reused or restored, and it can&apos;t earn or spend points after it is closed.</p>
      </section>

      <section className="mt-8 space-y-3 text-primary-warm">
        <h2 className="font-serif-warm text-2xl font-bold">Contact</h2>
        <p>Questions about these terms can go to the truck. Contact: Captain G&apos;s, [truck email placeholder].</p>
      </section>

      <p className="mt-10"><Link href="/" className="font-bold text-royal-warm">Back to the menu</Link></p>
    </main>
  );
}
