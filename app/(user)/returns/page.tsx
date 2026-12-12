import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "No Returns Policy | Shivshambho",
  description:
    "Papad is a food item, so we do not accept returns. We replace or refund damaged or wrong items reported within 48 hours.",
};

export default function ReturnsPage() {
  return (
    <main className="min-h-screen bg-[#faf8f5] pt-32 pb-20">
      <div className="max-w-3xl mx-auto px-6">
        <h1 className="text-4xl font-serif text-stone-900 mb-2">
          No Returns Policy
        </h1>
        <p className="text-stone-400 text-sm mb-10">Last updated: December 2026</p>

        <div className="space-y-8 text-stone-600 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              1. We Do Not Accept Returns
            </h2>
            <p>
              Papad is a food item. For food safety and hygiene we cannot take
              back a product after it leaves our kitchen. This applies to opened
              and unopened packs. We also do not offer exchanges.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              2. Damaged or Wrong Item
            </h2>
            <p>
              If your parcel arrives damaged, or you receive a wrong or missing
              item, tell us within <strong>48 hours</strong> of delivery. Send a
              photo of the parcel and the product, and we will replace the item
              or refund it. This is our only after-delivery claim.
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Include your order number and clear photos</li>
              <li>Email us at adinathgaware23072003@gmail.com</li>
              <li>We reply within 48 hours</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              3. Not Covered
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Claims made after 48 hours of delivery</li>
              <li>Damage caused by wrong storage after delivery</li>
              <li>Change of mind, or not liking the taste</li>
              <li>Opened packs with no damage or quality issue</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              4. Refunds for Approved Claims
            </h2>
            <p>
              For an approved claim we refund to the original payment method in 5
              to 7 business days, or we ship a free replacement if you prefer.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              5. Order Cancellation
            </h2>
            <p>
              You can still cancel an order while its status is PENDING, from
              your Orders page. Once the order is packed or shipped, cancellation
              is not possible.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-stone-900 mb-3">
              6. Contact Us
            </h2>
            <p>For any claim or question about this policy, contact us at:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Email: adinathgaware23072003@gmail.com</li>
              <li>Phone: +91 78229 01803</li>
              <li>Please include your order number in all messages</li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
