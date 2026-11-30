import { useEffect, useState } from 'react';
import DisplaySections from '../components/display/DisplaySections';
import { formatDate } from '../lib/time';
import '../styles/display.css';

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' });

/**
 * Home is the campus information display: Events, Notices and Lost & Found
 * rotate automatically (one at a time on desktop, stacked on phones). It is the
 * same board shown in the lobby, inside the normal navigation.
 */
export default function Home() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    document.title = 'Campus Information — KDU Global UIDS';
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="disp home-display">
      <div className="disp-home-head">
        <div>
          <p className="disp-eyebrow">Kyungdong University · Global Campus</p>
          <h1 className="disp-title">Campus Information</h1>
        </div>
        <div className="disp-clock">
          <div className="disp-time">{timeFmt.format(now)}</div>
          <div className="disp-date-sm">{formatDate(now)} · KST</div>
        </div>
      </div>
      <DisplaySections variant="home" intervalMs={30000} />
    </div>
  );
}
