import Link from "next/link";
import type { Metadata } from "next";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = {
  title: "Terms of Service and Privacy Policy — Captain G's",
};

export default function TermsPage() {
  return (
    <SiteFrame accountLabel="Sign in">
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-primary-warm">This is a plain-language summary of how Captain G&apos;s handles an account. It is not a long legal contract.</p>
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
        <p>Points are earned and used only at the truck, when you show your code. They have no cash value, and you can&apos;t spend them online. The truck may change or end the program.</p>
        <p>Each item priced at $3.00 or more earns 1 point per item you buy. Anything under $3.00, such as a soda or Coastal Cob, earns none. A Paradise Combo earns 5 points, and the food inside that combo does not earn more on top. Bermuda Style earns 10 points each. The Skipper and The Captain G earn 5 each. The Presidential Suite earns 10. A line counts only its highest of those, and the quantity multiplies.</p>
        <p>When you use points, each item&apos;s pre-tax price is rounded to the nearest nickel and then added up. One point covers $0.05 of that total. If you don&apos;t have enough, the crew charges you the regular price.</p>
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
    </SiteFrame>
  );
}
