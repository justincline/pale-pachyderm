import Logo from './components/Logo';
import { useEffect } from 'react';
import Admin from './admin/Admin';
import Display from './display/Display';
import HowTo from './HowTo';
import { useGameState } from './useGameState';

export default function App() {
  const { data, connected, setData } = useGameState();
  const path = location.pathname.replace(/\/+$/, '');
  const theme = data?.event.theme;
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
  }, [theme]);
  if (path !== '/admin' && path !== '/display' && path !== '/how-to') {
    return (
      <main className="home">
        <Logo />
        <h1>Pale Pachyderm</h1>
        <a className="button primary" href="/admin">Run the game</a>
        <a className="button" href="/display">Open the TV display</a>
        <a className="button" href="/how-to">How to run it</a>
      </main>
    );
  }
  if (!data) return <p className="loading">Connecting…</p>;
  if (path === '/how-to') return <HowTo data={data} />;
  if (path === '/display') return <Display data={data} connected={connected} />;
  return <Admin data={data} connected={connected} setData={setData} />;
}
