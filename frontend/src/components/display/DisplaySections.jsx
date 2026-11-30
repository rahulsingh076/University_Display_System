import { useEffect, useMemo, useState } from 'react';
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

const isPriority = (x) => Boolean(x && (x.pinned || x.priority === 'HIGH' || x.priority === 'URGENT'));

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

// Deterministic shuffle: stable for a given seed, reshuffles when the seed changes.
function seededShuffle(arr, seed) {
  const a = arr.slice();
  let s = (seed % 2147483647) + 1;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Priority items shuffle among themselves and stay on top; the rest shuffle below.
function orderWithPriority(items, seed) {
  const pri = items.filter(isPriority);
  const rest = items.filter((x) => !isPriority(x));
  return [...seededShuffle(pri, seed), ...seededShuffle(rest, seed + 101)];
}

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

function NoticesSection({ data, seed }) {
  const all = useMemo(() => {
    const seen = new Set();
    const merged = [...((data && data.important) || []), ...((data && data.latest) || [])].filter((n) => n && !seen.has(n.id) && seen.add(n.id));
    return orderWithPriority(merged, seed).slice(0, 6);
  }, [data, seed]);
  if (!all.length) return <p className="disp-empty">No notices to show right now.</p>;
  return (
    <div className="disp-cardgrid">
      {all.map((n) => (
        <article className={`disp-card ${isPriority(n) ? 'is-priority' : ''}`} key={n.id}>
          <div className="disp-card-tags">
            <span className="disp-chip">{n.category}</span>
            {n.pinned && <span className="disp-chip urgent">Pinned</span>}
            {!n.pinned && isPriority(n) && <span className="disp-chip urgent">Important</span>}
          </div>
          <h3 className="disp-card-title">{n.title}</h3>
          {n.summary && <p className="disp-card-sum">{n.summary}</p>}
        </article>
      ))}
    </div>
  );
}

function EventsSection({ data, seed }) {
  const all = useMemo(() => {
    const events = ((data && data.data) || []).filter((e) => e.state !== 'CANCELLED');
    return orderWithPriority(events, seed).slice(0, 6);
  }, [data, seed]);
  if (!all.length) return <p className="disp-empty">No upcoming events.</p>;
  return (
    <div className="disp-cardgrid">
      {all.map((e) => (
        <article className={`disp-card event ${e.state === 'POSTPONED' ? 'postponed' : ''} ${isPriority(e) ? 'is-priority' : ''}`} key={e.id}>
          <div className="disp-ev-date">{fmt(evFmt, e.start)}</div>
          <h3 className="disp-card-title">{e.title}</h3>
          <div className="disp-card-meta">
            {(e.venue || e.venueBuilding) && <span>{e.venue || e.venueBuilding}</span>}
            {e.state === 'POSTPONED' && <span className="disp-badge warn">Postponed</span>}
            {isPriority(e) && e.state !== 'POSTPONED' && <span className="disp-badge pri">Important</span>}
          </div>
        </article>
      ))}
    </div>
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

function LostFoundSection({ data, seed }) {
  const all = useMemo(() => seededShuffle((data && data.data) || [], seed).slice(0, 6), [data, seed]);
  if (!all.length) return <p className="disp-empty">Nothing reported right now.</p>;
  return (
    <div className="disp-cardgrid">
      {all.map((i) => (
        <article className="disp-card lf" key={i.id}>
          <div className="disp-lf-media">
            <ItemThumb item={i} />
            <span className={`disp-type ${i.type === 'FOUND' ? 'found' : 'lost'}`}>{i.type}</span>
          </div>
          <div className="disp-lf-info">
            <div className="disp-card-title sm">{i.title}</div>
            <div className="disp-card-meta"><span>{lfLabel(i.category)} · {i.location} · {fmt(dayFmt, i.postedAt)}</span></div>
          </div>
        </article>
      ))}
    </div>
  );
}

/**
 * Rotating Events -> Notices -> Lost & Found sections, each shown as cards.
 * Desktop/TV: one section at a time, auto-advancing; the items reshuffle every
 * loop (priority items stay on top and shuffle among themselves). Phone: all
 * three stacked and scrollable. Re-fetches every minute.
 */
export default function DisplaySections({ variant = 'home', intervalMs = 30000 }) {
  const mobile = useIsMobile();
  const [active, setActive] = useState(0);
  const [seed, setSeed] = useState(1);

  const notices = useApi(getHome, []);
  const events = useApi(() => listPublicEvents({ state: 'UPCOMING', limit: 12 }), []);
  const items = useApi(() => listPublicItems({ limit: 24 }), []);

  useEffect(() => {
    const id = setInterval(() => {
      notices.reload();
      events.reload();
      items.reload();
      setSeed((s) => s + 1);
    }, 60000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mobile) return undefined;
    const id = setInterval(() => {
      setActive((a) => (a + 1) % SECTIONS.length);
      setSeed((s) => s + 1);
    }, intervalMs);
    return () => clearInterval(id);
  }, [mobile, intervalMs]);

  const render = (key) => {
    if (key === 'events') return <EventsSection data={events.data} seed={seed} />;
    if (key === 'notices') return <NoticesSection data={notices.data} seed={seed} />;
    return <LostFoundSection data={items.data} seed={seed} />;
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
          <button key={s.key} type="button" role="tab" aria-selected={i === active} className={i === active ? 'active' : ''} onClick={() => { setActive(i); setSeed((v) => v + 1); }}>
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
