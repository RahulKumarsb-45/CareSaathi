import React from "react";
import Link from "next/link";
import { HeartHandshake, MessageCircle } from "lucide-react";
import { buildWhatsAppSupportUrl } from "@/lib/whatsapp";

export function Footer() {
  const waUrl = buildWhatsAppSupportUrl();
  return (
    <footer className="border-t border-[#E7E1D9] bg-white py-12 text-sm text-[#64736F]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#0F625D]">
            <HeartHandshake className="h-5 w-5" />
            <span className="text-base font-bold">Care Saathi</span>
          </div>
          <p className="text-xs font-medium text-[#1D2927]">Your Trusted Personal Care Companion</p>
          <p className="text-xs leading-relaxed">
            Dignified, non-clinical personal hygiene assistance at home for elderly individuals and families.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D2927]">Quick Links</h3>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/" className="hover:text-[#0F625D]">Home</Link></li>
            <li><Link href="/about" className="hover:text-[#0F625D]">About Us</Link></li>
            <li><Link href="/book" className="hover:text-[#0F625D]">Book Care</Link></li>
            <li><Link href="/services" className="hover:text-[#0F625D]">Care Services</Link></li>
            <li><Link href="/tips" className="hover:text-[#0F625D]">Care Tips</Link></li>
            <li><Link href="/caregiver" className="hover:text-[#0F625D]">Become a Caregiver</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D2927]">Support</h3>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/about#contact" className="hover:text-[#0F625D]">Contact Us</Link></li>
            <li><Link href="/about#faq" className="hover:text-[#0F625D]">FAQs</Link></li>
            <li><Link href="/dashboard" className="hover:text-[#0F625D]">Help &amp; Support</Link></li>
            {waUrl ? (
              <li>
                <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#16A34A] hover:underline">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
                </a>
              </li>
            ) : (
              <li className="text-[11px] text-[#64736F]">WhatsApp: Configure NEXT_PUBLIC_SUPPORT_WHATSAPP</li>
            )}
            <li><span className="text-[#1D2927]">Emergency Guidance: Call <strong>112</strong> / <strong>108</strong></span></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D2927]">Legal &amp; Safety</h3>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/about#privacy" className="hover:text-[#0F625D]">Privacy Policy</Link></li>
            <li><Link href="/about#standards" className="hover:text-[#0F625D]">Terms &amp; Conditions</Link></li>
            <li><Link href="/about#standards" className="hover:text-[#0F625D]">Cancellation Policy</Link></li>
            <li><Link href="/about#standards" className="hover:text-[#0F625D]">Caregiver Guidelines</Link></li>
            <li><Link href="/about#privacy" className="hover:text-[#0F625D]">Consent &amp; Safety Policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-7xl border-t border-[#E7E1D9] px-4 pt-6 text-xs text-[#64736F] sm:px-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <strong>Disclaimer:</strong> Care Saathi provides strictly non-clinical personal hygiene assistance and is not a hospital, nursing agency, or ambulance service.
        </p>
        <p>© {new Date().getFullYear()} Care Saathi. All rights reserved.</p>
      </div>
    </footer>
  );
}
