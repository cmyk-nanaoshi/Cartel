import { useNavigate } from 'react-router-dom';
import { LogoGrand } from '../components/Brand';
import { setSetting } from '../lib/db';

// Première ouverture (maquette « Bienvenue ») : dire ce que fait l'app avant de demander la caméra.
// Photo : Hokusai, « Sous la vague au large de Kanagawa », Art Institute of Chicago 1925.3245, domaine public.
export function Welcome({ onDone }: { onDone: () => void }) {
  const nav = useNavigate();
  async function start() {
    await setSetting('welcomed', true);
    onDone();
    nav('/', { replace: true });
  }
  return (
    <main className="welcome">
      <div className="welcome-logo">
        <LogoGrand size={40} />
      </div>
      <div>
        <h1 className="t-title">Vos œuvres photographiées, à portée de main.</h1>
        <p className="t-muted" style={{ marginTop: 4 }}>Gardez-les en un clic.</p>
      </div>
      <div className="photo">
        <img src="/accueil.jpg" alt="Une estampe de Hokusai accrochée au mur d’un musée, avec son cartel" />
      </div>
      <button className="btn btn-block" onClick={start}>
        Commencer
      </button>
    </main>
  );
}
