import { useEffect, useState } from 'react';
import { Check } from './pages/Check';
import { ClassPage } from './pages/Class';
import { Evidence } from './pages/Evidence';
import { Game } from './pages/Game';
import { Home } from './pages/Home';
import { Play } from './pages/Play';
import { Title } from './pages/Title';
import { useRoute, type PageId } from './ui/route';

const TABS: { id: PageId; name: string; title: string }[] = [
  { id: '', name: 'Game', title: 'Misrule: catch the rule behind a wrong answer' },
  { id: 'finder', name: 'Look up', title: 'Look up a wrong answer | Misrule' },
  { id: 'check', name: 'Check', title: 'Check a method | Misrule' },
  { id: 'play', name: 'Play a part', title: 'Play a part | Misrule' },
  { id: 'class', name: 'Class', title: 'Check a whole class | Misrule' },
  { id: 'evidence', name: 'Evidence', title: 'Evidence | Misrule' },
];

export function App() {
  const { page, params } = useRoute();
  const tab = TABS.find(t => t.id === page) ?? TABS[0];
  const [title, setTitle] = useState(true);
  // Anyone who goes straight to a tool has no need of the opening screen on the way back.
  useEffect(() => { document.title = tab.title; if (tab.id) setTitle(false); }, [tab]);
  if (title && tab.id === '') return <Title onStart={() => { setTitle(false); window.scrollTo(0, 0); }} />;
  return (
    <div className={tab.id === '' ? 'book gaming' : 'book'}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to the page</a>
      <header className="cover">
        <a className="plate" href="#/" onClick={() => setTitle(true)}><strong>Misrule</strong><span>Catch the rule behind a wrong answer</span></a>
        <nav aria-label="Pages">
          {TABS.map(t => <a key={t.id} href={`#/${t.id}`} aria-current={t === tab ? 'page' : undefined}>{t.name}</a>)}
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="page">
        {tab.id === '' && <Game />}
        {tab.id === 'finder' && <Home />}
        {tab.id === 'check' && <Check key={params.toString()} params={params} />}
        {tab.id === 'play' && <Play />}
        {tab.id === 'class' && <ClassPage />}
        {tab.id === 'evidence' && <Evidence />}
      </main>
    </div>
  );
}
