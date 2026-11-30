import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DisplaySections from '../components/display/DisplaySections';
import '../styles/display.css';

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' });
const dateFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Seoul' });

/**
 * Full-screen lobby display (route /display). No navigation; the three sections
 * rotate on their own. A Log in button and a QR code let people open the portal.
 */
export default function DisplayBoard() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    document.title = 'Campus Information — KDU Global';
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="disp tv">
      <header className="disp-top">
        <div className="disp-brand">
          <img src="/assets/kdu-mark.svg" alt="" className="disp-logo" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div>
            <p className="disp-eyebrow">Kyungdong University · Global Campus</p>
            <h1 className="disp-title">Campus Information</h1>
          </div>
        </div>
        <div className="disp-top-right">
          <Link to="/login" className="disp-login">Log in</Link>
          <div className="disp-clock">
            <div className="disp-time">{timeFmt.format(now)}</div>
            <div className="disp-date">{dateFmt.format(now)}</div>
          </div>
        </div>
      </header>

      <main className="disp-main">
        <DisplaySections variant="tv" intervalMs={30000} />
      </main>

      <footer className="disp-foot">
        <div className="disp-qr">
          <img src="/assets/display-qr.svg" alt="QR code to open the campus portal" className="disp-qr-img" />
          <div className="disp-qr-text">
            <strong>Scan to open on your phone</strong>
            <span>See full details, report or claim an item</span>
          </div>
        </div>
        <span className="disp-live"><span className="disp-live-dot" /> Live · updates every minute</span>
      </footer>
    </div>
  );
}
