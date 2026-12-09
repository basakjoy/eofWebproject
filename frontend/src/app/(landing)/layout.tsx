'use client';

import Navbar from '@/components/common/Navbar';
import BottomNavbar from '@/components/common/BottomNavbar';
import Footer from '@/components/common/Footer';
import LiveSocialProofPopup from '@/components/common/LiveSocialProofPopup';

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-white min-h-screen selection:bg-primary selection:text-white font-sans antialiased overflow-x-hidden">
      <Navbar />
      <main className="bg-background">{children}</main>
      <LiveSocialProofPopup />
      <BottomNavbar />
      <Footer />
    </div>
  );
}
