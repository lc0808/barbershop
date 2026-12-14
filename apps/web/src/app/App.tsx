import { UI_MESSAGES } from './messages';

/** Raiz da aplicação web; por enquanto mostra só a página inicial provisória. */
export function App() {
  return (
    <main className="grid min-h-dvh place-content-center gap-2 text-center">
      <h1 className="text-4xl font-semibold">{UI_MESSAGES.HOME.TITLE}</h1>
      <p>{UI_MESSAGES.HOME.SUBTITLE}</p>
    </main>
  );
}
