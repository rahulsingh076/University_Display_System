import { useEffect, useState } from 'react';
import useApi from '../../hooks/useApi';
import { getHome } from '../../api/notices';
import { listPublicEvents } from '../../api/events';
import { listPublicItems, publicPhotoUrl } from '../../api/lostFound';
import { lfLabel } from '../../lib/lostFoundLabels';
import LfCategoryIcon from '../lostFound/LfCategoryIcon';

const SECTIONS = [
  { key: 'events', label: 'Events' },
  { key: 'notices', label: 'Notices' },
  { key: 'lostfound', label: 'Lost & Found' },
];

const dayFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Seoul' });
const evFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' });
const fmt = (f, v) => {
  if (!v) return '';
  try {
    return f.format(new Date(v));
  } catch {
    return '';
  }
};

function useIsMobile() {
  const [mobile, setMobile] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false));
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

function NoticesSection({ data }) {
  const important = (data && data.important) || [];
  const latest = (data && data.latest) || [];
  const seen = new Set();
  const notices = [...important, ...latest].filter((n) => n && !seen.has(n.id) && seen.add(n.id));
  const feature = notices[0];
  const rest = notices.slice(1, 6);
  if (!feature) return <p className="disp-empty">No notices to show right now.</p>;
  return (
    <div className="disp-sec-body">
      <article className="disp-feature">
        <div className="disp-tags">
          <span className="disp-chip">{feature.category}</span>
          {feature.department && <span className="disp-chip ghost">{feature.department}</span>}
          {feature.priority > 0 && <span className="disp-chip urgent">Important</span>}
        </div>
        <h3 className="disp-feature-title">{feature.title}</h3>
        {feature.summary && <p className="disp-feature-sum">{feature.summary}</p>}
      </article>
      <ul className="disp-list">
        {rest.map((n) => (
          <li key={n.id}>
            <span className="disp-dot" />
            <span className="disp-item-title">{n.title}</span>
            <span className="disp-item-meta">{n.category}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EventsSection({ data }) {
  const events = ((data && data.data) || []).filter((e) => e.state !== 'CANCELLED').slice(0, 6);
  if (!events.length) return <p className="disp-empty">No upcoming events.</p>;
  return (
    <ul className="disp-ev-list disp-sec-body">
      {events.map((e) => (
        <li key={e.id} className={e.state === 'POSTPONED' ? 'postponed' : ''}>
          <div className="disp-ev-when">{fmt(evFmt, e.start)}</div>
          <div className="disp-ev-body">
            <div className="disp-ev-title">{e.title}</div>
            {(e.venue || e.venueBuilding) && <div className="disp-ev-where">{e.venue || e.venueBuilding}</div>}
            {e.state === 'POSTPONED' && <span className="disp-badge warn">Postponed</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ItemThumb({ item }) {
  const photoId = (item.photoIds || [])[0];
  if (photoId) return <img className="disp-lf-photo" src={publicPhotoUrl(item.id, photoId)} alt="" loading="lazy" />;
  return (
    <div className="disp-lf-photo placeholder">
      <LfCategoryIcon category={item.category} size={34} />
    </div>
  );
}

function LostFoundSection({ data }) {
  const items = (data && data.data) || [];
  const found = items.filter((i) => i.type === 'FOUND').slice(0, 4);
  const lost = items.filter((i) => i.type === 'LOST').slice(0, 3);
  if (!found.length && !lost.length) return <p className="disp-empty">Nothing reported right now.</p>;
  return (
    <div className="disp-sec-body">
      {found.length > 0 && <h4 className="disp-lf-head found">Found — waiting at the office</h4>}
      <div className="disp-lf-grid">
        {found.map((i) => (
          <div className="disp-lf-card" key={i.id}>
            <ItemThumb item={i} />
            <div className="disp-lf-info">
              <div className="disp-item-title">{i.title}</div>
              <div className="disp-item-meta">{lfLabel(i.category)} · {i.location} · {fmt(dayFmt, i.postedAt)}</div>
            </div>
          </div>
        ))}
      </div>
      {lost.length > 0 && <h4 className="disp-lf-head lost">Lost — keep an eye out</h4>}
      <ul className="disp-list">
        {lost.map((i) => (
          <li key={i.id}>
            <span className="disp-dot lost" />
            <span className="disp-item-title">{i.title}</span>
            <span className="disp-item-meta">{i.location} · {fmt(dayFmt, i.postedAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Rotating Events -> Notices -> Lost & Found sections.
 * Desktop/TV: one section at a time, auto-advancing. Phone: all three stacked.
 * Re-fetches every minute so the content stays live.
 */
export default function DisplaySections({ variant = 'home', intervalMs = 30000 }) {
  const mobile = useIsMobile();
  const [active, setActive] = useState(0);

  const notices = useApi(getHome, []);
  const events = useApi(() => listPublicEvents({ state: 'UPCOMING', limit: 8 }), []);
  const items = useApi(() => listPublicItems({ limit: 12 }), []);

  useEffect(() => {
    const id = setInterval(() => {
      notices.reload();
      events.reload();
      items.reload();
    }, 60000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mobile) return undefined;
    const id = setInterval(() => setActive((a) => (a + 1) % SECTIONS.length), intervalMs);
    return () => clearInterval(id);
  }, [mobile, intervalMs]);

  const render = (key) => {
    if (key === 'events') return <EventsSection data={events.data} />;
    if (key === 'notices') return <NoticesSection data={notices.data} />;
    return <LostFoundSection data={items.data} />;
  };

  if (mobile) {
    return (
      <div className={`disp-sections stacked ${variant}`}>
        {SECTIONS.map((s) => (
          <section className="disp-panel" key={s.key}>
            <h2 className="disp-h">{s.label}</h2>
            {render(s.key)}
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className={`disp-sections ${variant}`}>
      <div className="disp-tabs" role="tablist" aria-label="Sections">
        {SECTIONS.map((s, i) => (
          <button key={s.key} type="button" role="tab" aria-selected={i === active} className={i === active ? 'active' : ''} onClick={() => setActive(i)}>
            {s.label}
          </button>
        ))}
      </div>
      <section className="disp-panel single" key={SECTIONS[active].key} aria-live="polite">
        <h2 className="disp-h">{SECTIONS[active].label}</h2>
        {render(SECTIONS[active].key)}
      </section>
      <div className="disp-progress" aria-hidden="true">
        <span key={active} style={{ animationDuration: `${intervalMs}ms` }} />
      </div>
    </div>
  );
}

