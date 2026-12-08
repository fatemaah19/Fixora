import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Wallet, CheckCircle2, Clock3 } from 'lucide-react';
import { LanguageToggle } from '@/components/LanguageToggle';
import { HeaderLogout } from '@/components/HeaderLogout';
import { WorkerPaymentTotals } from '@/components/BookingPayment';
import { WorkerEarnings } from '@/components/worker/WorkerEarnings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function WorkerEarningsPage() {
  if (!supabaseAuthEnabled) return <WorkerEarnings />;

  return (
    <main className="fx-earnings-page">
      <div className="fx-earnings-container">

        <div className="fx-earnings-topbar">
          <Link href="/worker/dashboard" className="fx-earnings-back">
            <ArrowLeft size={18} />
            Dashboard / ڈیش بورڈ
          </Link>

          <div className="fx-earnings-actions">
            <LanguageToggle />
            <HeaderLogout />
          </div>
        </div>

        <section className="fx-earnings-hero">
          <div className="fx-earnings-hero-content">
            <div className="fx-earnings-eyebrow">
              <Wallet size={17} />
              FIXORA WORKSPACE
            </div>

            <h1>Earnings / آمدنی</h1>
            <p>
              Track your completed payments and pending payments
              in one place.
            </p>
          </div>

          <div className="fx-earnings-hero-icon">
            <Wallet size={42} strokeWidth={2} />
          </div>
        </section>

        <section className="fx-earnings-main-card">
          <div className="fx-earnings-section-head">
            <div>
              <h2>Earnings overview</h2>
              <p>Keep track of your work and payments</p>
            </div>

            <span className="fx-earnings-section-icon">
              <Wallet size={22} />
            </span>
          </div>

          <WorkerPaymentTotals />

          <div className="fx-earnings-legend">
            <span>
              <CheckCircle2 size={17} />
              Payments done
            </span>
            <span>
              <Clock3 size={17} />
              Payments pending
            </span>
          </div>
        </section>

        <div className="fx-earnings-bottom">
          <Link href="/worker/jobs" className="fx-earnings-jobs-btn">
            View jobs / کام دیکھیں
            <ArrowUpRight size={19} />
          </Link>
        </div>

      </div>
    </main>
  );
}