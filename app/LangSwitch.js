'use client';
import { useEffect, useState } from 'react';
import { useT } from './i18n';
import { LANGS, pathFor, splitPath } from '../lib/i18n';

// מעבר בין השפות באותו עמוד: /terms <-> /en/terms <-> /ru/terms, כולל קישור לטיסה (?f=)
const META = { he: { label: 'עב', name: 'עברית' }, en: { label: 'EN', name: 'English' }, ru: { label: 'RU', name: 'Русский' } };

export default function LangSwitch() {
  const tr = useT();
  const others = LANGS.filter((l) => l !== tr.lang);
  const [here, setHere] = useState({ path: '/', search: '' });
  useEffect(() => {
    setHere({ path: splitPath(window.location.pathname).path, search: window.location.search });
  }, []);
  return (
    <span className="lang-chips">
      {others.map((l) => (
        <a key={l} href={pathFor(l, here.path) + here.search} hrefLang={l} lang={l} className="lang-chip"
          aria-label={META[l].name} title={META[l].name}
          onClick={() => { try { localStorage.setItem('kanaf:lang', l); } catch {} }}>
          {META[l].label}
        </a>
      ))}
    </span>
  );
}
