// pages/fila-maquina.tsx
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Link from 'next/link';

type Arquivo = {
  id: string;
  data: string | null;
  material: string;
  nome_arquivo: string;
  qtd_paginas: number;
  liberado_impressao: boolean;
  liberado_maquina: boolean;
};

const MATERIAIS = ['3M', 'DTF', 'Ritrama', 'Transparente'];

export default function FilaMaquinaPage() {
  const [arquivos, setArquivos] = useState<Arquivo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [processandoId, setProcessandoId] = useState<string | null>(null);
  const [materialSelecionado, setMaterialSelecionado] =
    useState<string>('3M'); // 3M pré-selecionado

  async function carregarArquivos() {
    setCarregando(true);
    setErro(null);

    const { data, error } = await supabase
      .from('arquivos')
      .select(
        'id, data, material, nome_arquivo, qtd_paginas, liberado_impressao, liberado_maquina'
      )
      .eq('liberado_impressao', true) // já liberado pelo Corel
      .eq('liberado_maquina', false) // ainda NÃO liberado na máquina
      .order('data', { ascending: false })
      .order('nome_arquivo', { ascending: true });

    if (error) {
      console.error(error);
      setErro('Erro ao carregar fila da máquina.');
    } else if (data) {
      setArquivos(data as Arquivo[]);
    }

    setCarregando(false);
  }

  useEffect(() => {
    carregarArquivos();

    const chArquivos = supabase
      .channel('fila_maquina_arquivos_cards')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'arquivos' },
        () => carregarArquivos()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(chArquivos);
    };
  }, []);

  async function liberarNaMaquina(arquivo: Arquivo) {
    setProcessandoId(arquivo.id);
    setErro(null);

    const { error } = await supabase
      .from('arquivos')
      .update({ liberado_maquina: true })
      .eq('id', arquivo.id);

    if (error) {
      console.error(error);
      setErro('Erro ao liberar arquivo na máquina.');
    } else {
      await carregarArquivos();
    }

    setProcessandoId(null);
  }

  const arquivosFiltrados = arquivos.filter(
    (a) => a.material === materialSelecionado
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
          <h1>Fila da Máquina</h1>
          <p>
            Arquivos já liberados pelo Corel, aguardando serem colocados nas
            máquinas de impressão.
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
          <Link href="/bater/maquina">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Bater Máquina
            </button>
          </Link>
        </div>
      </header>

      {carregando && <p>Carregando arquivos...</p>}
      {erro && <p style={{ color: 'red' }}>{erro}</p>}

      {!carregando && !erro && (
        <>
          {/* Área de cards (1 card por arquivo) */}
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
            {arquivosFiltrados.map((arq) => (
              <div
                key={arq.id}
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
                    {arq.nome_arquivo}
                  </div>

                  <div style={{ fontSize: 12, opacity: 0.7 }}>
                    {arq.material} • {arq.qtd_paginas} páginas
                  </div>

                  {arq.data && (
                    <div style={{ fontSize: 11, opacity: 0.6 }}>
                      {new Date(arq.data).toLocaleDateString('pt-BR')}
                    </div>
                  )}
                </div>

                {/* Aqui dá pra colocar informações extras se quiser, por enquanto deixo só um texto */}
                <div style={{ fontSize: 13, opacity: 0.8 }}>
                  Arquivo aguardando ser colocado na máquina.
                </div>

                {/* Botão no canto inferior direito */}
                <div
                  style={{
                    marginTop: 'auto',
                    display: 'flex',
                    justifyContent: 'flex-end',
                  }}
                >
                  <button
                    onClick={() => liberarNaMaquina(arq)}
                    disabled={processandoId === arq.id}
                    style={{
                      marginTop: 12,
                      padding: '6px 10px',
                      cursor: 'pointer',
                      opacity: processandoId === arq.id ? 0.6 : 1,
                    }}
                  >
                    Liberar na máquina
                  </button>
                </div>
              </div>
            ))}

            {arquivosFiltrados.length === 0 && (
              <p style={{ opacity: 0.7 }}>
                Nenhum arquivo para o material selecionado.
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
