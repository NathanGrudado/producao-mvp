// pages/index.tsx
import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <h1>Produção</h1>
      <p>Controle de arquivos impressos</p>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          marginTop: 24,
          maxWidth: 300,
        }}
      >
        <Link href="/adicionar-arquivo">
          <button
            style={{
              padding: 12,
              fontSize: 16,
              cursor: 'pointer',
              width: '100%',
            }}
          >
            Adicionar Arquivo
          </button>
        </Link>

        <Link href="/bater/mesa">
          <button
            style={{
              padding: 12,
              fontSize: 16,
              cursor: 'pointer',
              width: '100%',
            }}
          >
            Bater Mesa
          </button>
        </Link>

        <Link href="/bater/maquina">
          <button
            style={{
              padding: 12,
              fontSize: 16,
              cursor: 'pointer',
              width: '100%',
            }}
          >
            Bater Máquina
          </button>
        </Link>
      </div>
    </main>
  );
}
