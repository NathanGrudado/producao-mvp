// pages/bater/[tipo].tsx
import { useRouter } from 'next/router';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

type Pagina = {
  id: string;
  codigo: string;
  mesa_batida: boolean;
  maquina_batida: boolean;
  arquivo_id: string;
  arquivos?: any;
};

type PaginaLista = {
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
  nome_arquivo: string;
  material: string;
  data: string | null;
  qtd_paginas: number;
  paginasPendentes: {
    id: string;
    numero_pagina: number;
    codigo: string;
  }[];
};

export default function Bater() {
  const router = useRouter();
  const { tipo } = router.query; // 'mesa' ou 'maquina'

  const [codigo, setCodigo] = useState('');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [alerta, setAlerta] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [grupos, setGrupos] = useState<GrupoArquivo[]>([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [tipo]);

  useEffect(() => {
    carregarPendentes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipo]);

  async function carregarPendentes() {
    if (tipo !== 'maquina' && tipo !== 'mesa') {
      return;
    }

    setCarregandoLista(true);
    setErroLista(null);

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
          qtd_paginas,
          liberado_impressao,
          liberado_maquina
        )
      `
      )
      .order('arquivo_id', { ascending: true })
      .order('numero_pagina', { ascending: true });

    if (error) {
      console.error(error);
      setErroLista('Erro ao carregar páginas pendentes.');
      setCarregandoLista(false);
      return;
    }

    const paginas = (data as PaginaLista[]) || [];

    let filtradas: PaginaLista[] = [];

    if (tipo === 'maquina') {
      // Páginas que ainda NÃO foram batidas na máquina, com arquivo já liberado
      filtradas = paginas.filter((p) => {
        const arqRaw = p.arquivos;
        const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;
        if (!arq) return false;
        const liberadoCorel = arq.liberado_impressao === true;
        const liberadoMaquina = arq.liberado_maquina === true;

        return (
          liberadoCorel &&
          liberadoMaquina &&
          p.maquina_batida === false &&
          p.mesa_batida === false
        );
      });
    } else {
      // tipo === 'mesa'
      // Páginas que já foram batidas na máquina e ainda não na mesa
      filtradas = paginas.filter(
        (p) => p.maquina_batida === true && p.mesa_batida === false
      );
    }

    const mapa = new Map<string, GrupoArquivo>();

    for (const p of filtradas) {
      const arqRaw = p.arquivos;
      const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;
      if (!arq) continue;

      if (!mapa.has(p.arquivo_id)) {
        mapa.set(p.arquivo_id, {
          arquivo_id: p.arquivo_id,
          nome_arquivo: arq.nome_arquivo ?? '',
          material: arq.material ?? '',
          data: arq.data ?? null,
          qtd_paginas: arq.qtd_paginas ?? 0,
          paginasPendentes: [],
        });
      }

      mapa.get(p.arquivo_id)!.paginasPendentes.push({
        id: p.id,
        numero_pagina: p.numero_pagina,
        codigo: p.codigo,
      });
    }

    setGrupos(Array.from(mapa.values()));
    setCarregandoLista(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMensagem(null);
    setAlerta(null);

    const codigoTrim = codigo.trim();
    if (!codigoTrim) return;

    try {
      const { data, error } = await supabase
        .from('paginas')
        .select(
          `
          id,
          codigo,
          mesa_batida,
          maquina_batida,
          arquivo_id,
          arquivos (
            liberado_impressao,
            liberado_maquina
          )
        `
        )
        .eq('codigo', codigoTrim)
        .single();

      if (error || !data) {
        console.error(error);
        setAlerta('Página não encontrada.');
        setCodigo('');
        inputRef.current?.focus();
        return;
      }

      const pagina = data as Pagina;
      const agora = new Date().toISOString();

      const arqRaw = pagina.arquivos;
      const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;
      const liberadoCorel = arq?.liberado_impressao === true;
      const liberadoMaquina = arq?.liberado_maquina === true;

      if (tipo === 'maquina') {
        if (!liberadoCorel) {
          setAlerta('Arquivo ainda não foi liberado pelo Corel.');
        } else if (!liberadoMaquina) {
          setAlerta('Arquivo ainda não foi liberado na fila da máquina.');
        } else if (pagina.maquina_batida) {
          setAlerta('Página duplicada (máquina já batida).');
        } else {
          const { error: errUpdate } = await supabase
            .from('paginas')
            .update({ maquina_batida: true, maquina_batida_em: agora })
            .eq('id', pagina.id);

          if (errUpdate) {
            console.error(errUpdate);
            setAlerta('Erro ao marcar a página na MÁQUINA.');
          } else {
            setMensagem(`Página "${pagina.codigo}" marcada como batida na MÁQUINA.`);
          }
        }
      } else if (tipo === 'mesa') {
        if (!pagina.maquina_batida) {
          setAlerta('Essa página ainda não foi batida na MÁQUINA.');
        } else if (pagina.mesa_batida) {
          setAlerta('Página duplicada (mesa já batida).');
        } else {
          const { error: errUpdate } = await supabase
            .from('paginas')
            .update({ mesa_batida: true, mesa_batida_em: agora })
            .eq('id', pagina.id);

          if (errUpdate) {
            console.error(errUpdate);
            setAlerta('Erro ao marcar a página na MESA.');
          } else {
            setMensagem(`Página "${pagina.codigo}" marcada como batida na MESA.`);
          }
        }
      } else {
        setAlerta('Tipo de batida inválido.');
      }

      // Depois de qualquer batida, recarrega os cards pendentes
      await carregarPendentes();
    } catch (err) {
      console.error(err);
      setAlerta('Erro inesperado ao processar o código.');
    } finally {
      setCodigo('');
      inputRef.current?.focus();
    }
  }

  const titulo =
    tipo === 'mesa'
      ? 'Bater Mesa'
      : tipo === 'maquina'
      ? 'Bater Máquina'
      : 'Bater';

  const descricao =
    tipo === 'maquina'
      ? 'Leia o QR das páginas que estão saindo da MÁQUINA.'
      : tipo === 'mesa'
      ? 'Leia o QR das páginas que estão chegando na MESA.'
      : '';

  return (
    <main
      style={{
        padding: 24,
        fontFamily: 'sans-serif',
        paddingBottom: 24,
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div>
          <h1>{titulo}</h1>
          <p>{descricao}</p>
        </div>

        <button
          type="button"
          onClick={() => router.push('/')}
          style={{ marginBottom: 0, padding: '6px 10px', cursor: 'pointer' }}
        >
          Menu Produção
        </button>
      </header>

      {/* Input do leitor */}
      <section
        style={{
          marginBottom: 24,
          padding: 12,
          borderRadius: 8,
          border: '1px solid #333',
          backgroundColor: '#111',
          maxWidth: 480,
        }}
      >
        <p>Leia o código com o leitor (ou digite o código e aperte Enter).</p>

        <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
          <input
            ref={inputRef}
            type="text"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            style={{
              fontSize: 20,
              padding: 8,
              width: '100%',
              backgroundColor: '#222',
              borderRadius: 4,
              border: '1px solid #444',
              color: '#fff',
            }}
          />
        </form>

        {mensagem && (
          <p style={{ marginTop: 12, color: 'lightgreen' }}>{mensagem}</p>
        )}
        {alerta && (
          <p style={{ marginTop: 12, color: 'red', fontWeight: 'bold' }}>
            {alerta}
          </p>
        )}
      </section>

      {/* Cards de arquivos com páginas pendentes */}
      <section>
        <h2 style={{ marginBottom: 12, fontSize: 18 }}>
          Páginas pendentes ({tipo === 'maquina' ? 'MÁQUINA' : 'MESA'})
        </h2>

        {carregandoLista && <p>Carregando páginas pendentes...</p>}
        {erroLista && <p style={{ color: 'red' }}>{erroLista}</p>}

        {!carregandoLista && !erroLista && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'nowrap',
              gap: 16,
              overflowX: 'auto',
              overflowY: 'auto',
              maxHeight: 'calc(100vh - 260px)',
              paddingBottom: 8,
            }}
          >
            {grupos.map((g) => (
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

                {/* Lista de páginas pendentes */}
                <div
                  style={{
                    fontSize: 13,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {g.paginasPendentes.map((p) => (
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

                  {g.paginasPendentes.length === 0 && (
                    <div style={{ opacity: 0.7 }}>
                      Nenhuma página pendente neste arquivo.
                    </div>
                  )}
                </div>
              </div>
            ))}

            {grupos.length === 0 && (
              <p style={{ opacity: 0.7 }}>
                Nenhuma página pendente no momento.
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
