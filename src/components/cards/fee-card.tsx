import { FEE_INCLUDES } from "@/lib/content";
import { formatTaka } from "@/lib/utils";

export function FeeCard({ feePerPerson, maxGuests }: { feePerPerson: number; maxGuests: number }) {
  return (
    <aside className="rounded-2xl bg-navy p-7 text-white">
      <div className="eyebrow text-[10px]">Registration package</div>
      <div className="my-2 text-4xl font-extrabold text-gold">{formatTaka(feePerPerson)}</div>
      <div className="text-xs font-bold text-gold">PER PERSON · নিজেসহ সর্বোচ্চ {maxGuests} জন</div>
      <p className="mt-4 text-sm leading-relaxed text-[#c5cfdd]">আপনার রেজিস্ট্রেশন ফি-তে থাকছে:</p>
      <ul className="my-5">
        {FEE_INCLUDES.map((item) => (
          <li key={item} className="border-b border-white/10 py-2.5 text-sm text-[#e1e7ef]">
            <span className="mr-2.5 text-gold" aria-hidden>
              ✓
            </span>
            {item}
          </li>
        ))}
      </ul>
      <p className="text-xs text-[#aab8ca]">
        🔒 পেমেন্ট শুধু আয়োজক কমিটির অফিসিয়াল নম্বরে পাঠান। Admin যাচাই করার পর রেজিস্ট্রেশন Confirmed হবে।
      </p>
    </aside>
  );
}
