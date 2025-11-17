// pages/corel.tsx
import { FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Link from 'next/link';
import { QRCodeCanvas } from 'qrcode.react';

type PaginaComArquivo = {
  id: string;
  numero_pagina: number;
  codigo: string;
  arquivo_id: string;
  arquivos: any;
};

type GrupoArquivo = {
  arquivo_id: string;
  data: string | null;
  material: string;
  nome_arquivo: string;
  qtd_paginas: number;
  paginas: {
    id: string;
    numero_pagina: number;
    codigo: string;
  }[];
};

export default function CorelPage() {
  const [grupos, setGrupos] = useState<GrupoArquivo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [processandoArquivoId, setProcessandoArquivoId] =
    useState<string | null>(null);

  // Modal QR
  const [codigoSelecionado, setCodigoSelecionado] = useState<string | null>(
    null
  );
  const [copiouImagem, setCopiouImagem] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Modal Adicionar Arquivo
  const [mostrarModalAdicionar, setMostrarModalAdicionar] = useState(false);
  const [novoData, setNovoData] = useState<string>('');
  const [novoMaterial, setNovoMaterial] = useState<string>('3M');
  const [novoNome, setNovoNome] = useState<string>('');
  const [novoQtdPaginas, setNovoQtdPaginas] = useState<number>(1);
  const [salvandoArquivo, setSalvandoArquivo] = useState(false);
  const [erroAdicionar, setErroAdicionar] = useState<string | null>(null);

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
        arquivo_id,
        arquivos (
          id,
          data,
          material,
          nome_arquivo,
          qtd_paginas,
          liberado_impressao
        )
      `
      )
      .order('arquivo_id', { ascending: true })
      .order('numero_pagina', { ascending: true });

    if (error) {
      console.error(error);
      setErro('Erro ao carregar páginas para o Corel.');
      setCarregando(false);
      return;
    }

    const paginas = (data as PaginaComArquivo[]).filter((p) => {
      const arqRaw = p.arquivos;
      const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;
      return arq?.liberado_impressao === false;
    });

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
          paginas: [],
        });
      }

      mapa.get(p.arquivo_id)!.paginas.push({
        id: p.id,
        numero_pagina: p.numero_pagina,
        codigo: p.codigo,
      });
    }

    setGrupos(Array.from(mapa.values()));
    setCarregando(false);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function liberarArquivo(arquivoId: string) {
    setProcessandoArquivoId(arquivoId);
    setErro(null);

    const { error } = await supabase
      .from('arquivos')
      .update({ liberado_impressao: true })
      .eq('id', arquivoId);

    if (error) {
      console.error(error);
      setErro('Erro ao liberar arquivo para impressão.');
    } else {
      await carregar();
    }

    setProcessandoArquivoId(null);
  }

  function copiarImagem() {
    const canvas = qrCanvasRef.current;
    if (!canvas || !('clipboard' in navigator)) {
      alert(
        'Seu navegador não suporta copiar imagem direto. Tente salvar a imagem e importar no Corel.'
      );
      return;
    }

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        // @ts-ignore
        const item = new ClipboardItem({ 'image/png': blob });
        // @ts-ignore
        await navigator.clipboard.write([item]);
        setCopiouImagem(true);
        setTimeout(() => setCopiouImagem(false), 1500);
      } catch (err) {
        console.error(err);
        alert(
          'Não foi possível copiar a imagem. Tente clicar com o botão direito e salvar a imagem.'
        );
      }
    });
  }

  async function handleAdicionarArquivo(e: FormEvent) {
    e.preventDefault();
    setErroAdicionar(null);

    if (!novoData || !novoMaterial || !novoNome || !novoQtdPaginas) {
      setErroAdicionar('Preencha todos os campos.');
      return;
    }

    if (novoQtdPaginas <= 0) {
      setErroAdicionar('Quantidade de páginas deve ser maior que zero.');
      return;
    }

    setSalvandoArquivo(true);

    try {
      const { data: arqData, error: arqError } = await supabase
        .from('arquivos')
        .insert({
          data: novoData,
          material: novoMaterial,
          nome_arquivo: novoNome,
          qtd_paginas: novoQtdPaginas,
        })
        .select('id')
        .single();

      if (arqError || !arqData) {
        console.error(arqError);
        setErroAdicionar('Erro ao criar arquivo.');
        setSalvandoArquivo(false);
        return;
      }

      const arquivoId = arqData.id as string;

      const paginasParaInserir = Array.from(
        { length: novoQtdPaginas },
        (_, idx) => {
          const numero = idx + 1;
          const codigo = `${novoMaterial} ${novoNome}-${numero}`;
          return {
            arquivo_id: arquivoId,
            numero_pagina: numero,
            codigo,
          };
        }
      );

      const { error: pagError } = await supabase
        .from('paginas')
        .insert(paginasParaInserir);

      if (pagError) {
        console.error(pagError);
        setErroAdicionar('Erro ao criar páginas do arquivo.');
        setSalvandoArquivo(false);
        return;
      }

      setMostrarModalAdicionar(false);
      setNovoData('');
      setNovoMaterial('3M');
      setNovoNome('');
      setNovoQtdPaginas(1);
      await carregar();
    } catch (err) {
      console.error(err);
      setErroAdicionar('Erro inesperado ao adicionar arquivo.');
    } finally {
      setSalvandoArquivo(false);
    }
  }

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <div>
          <h1>Corel – Arquivos aguardando liberação</h1>
          <p>
            Aqui o setor do Corel adiciona os arquivos, gera/cola os QR Codes e
            libera os jobs para a fila da máquina.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            style={{ padding: '8px 12px', cursor: 'pointer' }}
            onClick={() => setMostrarModalAdicionar(true)}
          >
            + Adicionar arquivo
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <Link href="/">
              <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
                Menu Produção
              </button>
            </Link>
            <Link href="/fila-maquina">
              <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
                Fila da Máquina
              </button>
            </Link>
          </div>
        </div>
      </header>

      {carregando && <p>Carregando arquivos...</p>}
      {erro && <p style={{ color: 'red' }}>{erro}</p>}

      {!carregando && !erro && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            gap: 16,
            overflowX: 'auto',
            overflowY: 'auto',
            maxHeight: 'calc(100vh - 180px)',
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

                {/* Removido "3M • data" a seu pedido */}

                <div style={{ fontSize: 12, opacity: 0.7 }}>
                  {g.material} • {g.qtd_paginas} páginas
                </div>
              </div>

              {/* Lista de páginas (sem scroll interno, card cresce) */}
              <div
                style={{
                  fontSize: 13,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                {g.paginas.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '4px 6px',
                      borderRadius: 4,
                      backgroundColor: '#191919',
                    }}
                  >
                    <div>
                      {/* AGORA: código em cima, página embaixo */}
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
                    <button
                      style={{
                        padding: '3px 6px',
                        fontSize: 11,
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setCodigoSelecionado(p.codigo);
                        setCopiouImagem(false);
                      }}
                    >
                      QR
                    </button>
                  </div>
                ))}

                {g.paginas.length === 0 && (
                  <div style={{ opacity: 0.7 }}>Nenhuma página encontrada.</div>
                )}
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
                  onClick={() => liberarArquivo(g.arquivo_id)}
                  disabled={processandoArquivoId === g.arquivo_id}
                  style={{
                    marginTop: 8,
                    padding: '6px 10px',
                    cursor: 'pointer',
                    opacity: processandoArquivoId === g.arquivo_id ? 0.6 : 1,
                  }}
                >
                  Liberar arquivo
                </button>
              </div>
            </div>
          ))}

          {grupos.length === 0 && (
            <p style={{ opacity: 0.7 }}>
              Nenhum arquivo aguardando liberação.
            </p>
          )}
        </div>
      )}

      {/* Modal QR */}
      {codigoSelecionado && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => setCodigoSelecionado(null)}
        >
          <div
            style={{
              backgroundColor: '#111',
              padding: 24,
              borderRadius: 8,
              minWidth: 320,
              color: '#fff',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: 12 }}>QR da página</h2>

            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <QRCodeCanvas
                value={codigoSelecionado}
                size={150}
                ref={qrCanvasRef}
              />
            </div>

            <div
              style={{
                textAlign: 'center',
                marginTop: 4,
                marginBottom: 12,
                fontFamily: 'sans-serif',
                fontSize: 14,
              }}
            >
              {codigoSelecionado}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
                marginTop: 16,
              }}
            >
              <button
                onClick={copiarImagem}
                style={{ padding: '6px 10px', cursor: 'pointer' }}
              >
                {copiouImagem ? 'Imagem copiada!' : 'Copiar imagem'}
              </button>

              <button
                onClick={() => setCodigoSelecionado(null)}
                style={{ padding: '6px 10px', cursor: 'pointer' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Adicionar Arquivo */}
      {mostrarModalAdicionar && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => !salvandoArquivo && setMostrarModalAdicionar(false)}
        >
          <div
            style={{
              backgroundColor: '#111',
              padding: 24,
              borderRadius: 8,
              minWidth: 360,
              color: '#fff',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: 12 }}>
              Adicionar arquivo
            </h2>

            <form
              onSubmit={handleAdicionarArquivo}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <label style={{ fontSize: 13 }}>
                Data (aba)
                <input
                  type="date"
                  value={novoData}
                  onChange={(e) => setNovoData(e.target.value)}
                  style={{
                    width: '100%',
                    padding: 6,
                    marginTop: 2,
                    backgroundColor: '#222',
                    borderRadius: 4,
                    border: '1px solid #333',
                    color: '#fff',
                  }}
                />
              </label>

              <label style={{ fontSize: 13 }}>
                Material
                <select
                  value={novoMaterial}
                  onChange={(e) => setNovoMaterial(e.target.value)}
                  style={{
                    width: '100%',
                    padding: 6,
                    marginTop: 2,
                    backgroundColor: '#222',
                    borderRadius: 4,
                    border: '1px solid #333',
                    color: '#fff',
                  }}
                >
                  <option value="3M">3M</option>
                  <option value="DTF">DTF</option>
                  <option value="Transparente">Transparente</option>
                  <option value="Ritrama">Ritrama</option>
                </select>
              </label>

              <label style={{ fontSize: 13 }}>
                Nome do arquivo
                <input
                  type="text"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  style={{
                    width: '100%',
                    padding: 6,
                    marginTop: 2,
                    backgroundColor: '#222',
                    borderRadius: 4,
                    border: '1px solid #333',
                    color: '#fff',
                  }}
                />
              </label>

              <label style={{ fontSize: 13 }}>
                Quantidade de páginas
                <input
                  type="number"
                  min={1}
                  value={novoQtdPaginas}
                  onChange={(e) =>
                    setNovoQtdPaginas(parseInt(e.target.value, 10) || 1)
                  }
                  style={{
                    width: '100%',
                    padding: 6,
                    marginTop: 2,
                    backgroundColor: '#222',
                    borderRadius: 4,
                    border: '1px solid #333',
                    color: '#fff',
                  }}
                />
              </label>

              {erroAdicionar && (
                <p style={{ color: 'red', marginTop: 4 }}>{erroAdicionar}</p>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 8,
                  marginTop: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    !salvandoArquivo && setMostrarModalAdicionar(false)
                  }
                  style={{ padding: '6px 10px', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoArquivo}
                  style={{
                    padding: '6px 10px',
                    cursor: 'pointer',
                    opacity: salvandoArquivo ? 0.6 : 1,
                  }}
                >
                  {salvandoArquivo ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
