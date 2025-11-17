// pages/concluidos.tsx
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Link from 'next/link';

const MATERIAIS = ['3M', 'DTF', 'Ritrama', 'Transparente'];

type PaginaComArquivo = {
  id: string;
  numero_pagina: number;
  codigo: string;
  mesa_batida: boolean;
  maquina_batida: boolean;
  arquivo_id: string;
  arquivos: any;
};

type GrupoArquivo = {
  arquivo_id: string;
  data: string | null;
  material: string;
  nome_arquivo: string;
  qtd_paginas: number;
  paginasConcluidas: {
    id: string;
    numero_pagina: number;
    codigo: string;
  }[];
};

export default function ConcluidosPage() {
  const [grupos, setGrupos] = useState<GrupoArquivo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [materialSelecionado, setMaterialSelecionado] =
    useState<string>('3M');

  async function carregar() {
    setCarregando(true);
    setErro(null);

    const { data, error } = await supabase
      .from('paginas')
      .select(
        `
        id,
        numero_pagina,
        codigo,
        mesa_batida,
        maquina_batida,
        arquivo_id,
        arquivos (
          id,
          data,
          material,
          nome_arquivo,
          qtd_paginas
        )
      `
      )
      .eq('mesa_batida', true) // só páginas que já foram batidas na mesa
      .order('arquivo_id', { ascending: true })
      .order('numero_pagina', { ascending: true });

    if (error) {
      console.error(error);
      setErro('Erro ao carregar concluídos.');
      setCarregando(false);
      return;
    }

    const paginas = data as PaginaComArquivo[];

    const mapa = new Map<string, GrupoArquivo>();

    for (const p of paginas) {
      const arqRaw = p.arquivos;
      const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;
      if (!arq) continue;

      if (!mapa.has(p.arquivo_id)) {
        mapa.set(p.arquivo_id, {
          arquivo_id: p.arquivo_id,
          data: arq.data ?? null,
          material: arq.material ?? '',
          nome_arquivo: arq.nome_arquivo ?? '',
          qtd_paginas: arq.qtd_paginas ?? 0,
          paginasConcluidas: [],
        });
      }

      mapa.get(p.arquivo_id)!.paginasConcluidas.push({
        id: p.id,
        numero_pagina: p.numero_pagina,
        codigo: p.codigo,
      });
    }

    // só consideramos como "concluído" se TODAS as páginas foram batidas na mesa
    const gruposCompletos = Array.from(mapa.values()).filter(
      (g) => g.paginasConcluidas.length === g.qtd_paginas
    );

    setGrupos(gruposCompletos);
    setCarregando(false);
  }

  useEffect(() => {
    carregar();

    const chPaginas = supabase
      .channel('concluidos_paginas')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'paginas' },
        () => carregar()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(chPaginas);
    };
  }, []);

  const gruposFiltrados = grupos.filter(
    (g) => g.material === materialSelecionado
  );

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif', paddingBottom: 80 }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <div>
          <h1>Concluídos</h1>
          <p>
            Arquivos que já passaram por máquina e mesa, com todas as páginas batidas.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Menu Produção
            </button>
          </Link>
          <Link href="/corel">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Tela Corel
            </button>
          </Link>
          <Link href="/fila-maquina">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Fila da Máquina
            </button>
          </Link>
        </div>
      </header>

      {carregando && <p>Carregando arquivos concluídos...</p>}
      {erro && <p style={{ color: 'red' }}>{erro}</p>}

      {!carregando && !erro && (
        <>
          {/* Cards por arquivo concluído */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'nowrap',
              gap: 16,
              overflowX: 'auto',
              overflowY: 'auto',
              maxHeight: 'calc(100vh - 190px)',
              paddingBottom: 8,
            }}
          >
            {gruposFiltrados.map((g) => (
              <div
                key={g.arquivo_id}
                style={{
                  minWidth: 320,
                  backgroundColor: '#111',
                  borderRadius: 8,
                  padding: 12,
                  border: '1px solid #333',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Cabeçalho do card */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    borderBottom: '1px solid #333',
                    paddingBottom: 8,
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 16,
                    }}
                  >
                    {g.nome_arquivo}
                  </div>

                  <div style={{ fontSize: 12, opacity: 0.7 }}>
                    {g.material} • {g.qtd_paginas} páginas
                  </div>

                  {g.data && (
                    <div style={{ fontSize: 11, opacity: 0.6 }}>
                      {new Date(g.data).toLocaleDateString('pt-BR')}
                    </div>
                  )}
                </div>

                {/* Lista das páginas concluídas */}
                <div
                  style={{
                    fontSize: 13,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {g.paginasConcluidas.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        padding: '4px 6px',
                        borderRadius: 4,
                        backgroundColor: '#191919',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: 'monospace',
                          fontSize: 12,
                        }}
                      >
                        {p.codigo}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          opacity: 0.7,
                          marginTop: 2,
                        }}
                      >
                        Pág {p.numero_pagina}
                      </div>
                    </div>
                  ))}

                  {g.paginasConcluidas.length === 0 && (
                    <div style={{ opacity: 0.7 }}>
                      Nenhuma página concluída para este arquivo.
                    </div>
                  )}
                </div>

                <div
                  style={{
                    marginTop: 10,
                    fontSize: 11,
                    opacity: 0.8,
                    textAlign: 'right',
                  }}
                >
                  ✅ Arquivo concluído
                </div>
              </div>
            ))}

            {gruposFiltrados.length === 0 && (
              <p style={{ opacity: 0.7 }}>
                Nenhum arquivo concluído para o material selecionado.
              </p>
            )}
          </div>

          {/* Barra de materiais embaixo */}
          <div
            style={{
              position: 'fixed',
              left: '50%',
              transform: 'translateX(-50%)',
              bottom: 16,
              display: 'flex',
              gap: 8,
              backgroundColor: 'rgba(0,0,0,0.7)',
              padding: '6px 10px',
              borderRadius: 999,
              border: '1px solid #333',
              backdropFilter: 'blur(4px)',
            }}
          >
            {MATERIAIS.map((mat) => {
              const selecionado = mat === materialSelecionado;
              return (
                <button
                  key={mat}
                  onClick={() => setMaterialSelecionado(mat)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: selecionado ? '1px solid #fff' : '1px solid #555',
                    backgroundColor: selecionado ? '#eee' : '#222',
                    color: selecionado ? '#000' : '#fff',
                    fontSize: 12,
                    cursor: 'pointer',
                    minWidth: 70,
                  }}
                >
                  {mat}
                </button>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
