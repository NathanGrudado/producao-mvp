// pages/arquivos.tsx
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { QRCodeCanvas } from 'qrcode.react';
import Link from 'next/link';

type PaginaComArquivo = {
  id: string;
  numero_pagina: number;
  codigo: string;
  mesa_batida: boolean;
  maquina_batida: boolean;
  arquivo_id: string;
  // pode vir objeto ou array, então deixamos flexível
  arquivos: any;
};

export default function ArquivosPage() {
  const [paginas, setPaginas] = useState<PaginaComArquivo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [codigoSelecionado, setCodigoSelecionado] = useState<string | null>(
    null
  );
  const [copiouImagem, setCopiouImagem] = useState(false);

  // ref pro canvas do QR
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // busca inicial + realtime
  useEffect(() => {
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
            data,
            material,
            nome_arquivo,
            qtd_paginas
          )
        `
        )
        .order('numero_pagina', { ascending: true });

      if (error) {
        console.error(error);
        setErro('Erro ao carregar páginas.');
      } else if (data) {
        setPaginas(data as PaginaComArquivo[]);
      }
      setCarregando(false);
    }

    carregar();

    const channel = supabase
      .channel('paginas_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'paginas' },
        () => {
          carregar();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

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
        // @ts-ignore ClipboardItem pode não existir nos tipos, mas existe no navegador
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

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div>
          <h1>Arquivos para impressão</h1>
          <p>Visualização de todas as páginas, em tempo real.</p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Menu Produção
            </button>
          </Link>
          <Link href="/adicionar-arquivo">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Adicionar Arquivo
            </button>
          </Link>
          <Link href="/bater/mesa">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Bater Mesa
            </button>
          </Link>
          <Link href="/bater/maquina">
            <button style={{ padding: '6px 10px', cursor: 'pointer' }}>
              Bater Máquina
            </button>
          </Link>
        </div>
      </header>

      {carregando && <p>Carregando páginas...</p>}
      {erro && <p style={{ color: 'red' }}>{erro}</p>}

      {!carregando && !erro && (
        <div
          style={{
            maxHeight: '70vh',
            overflowY: 'auto',
            border: '1px solid #444',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 14,
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#222', color: '#fff' }}>
                <th style={{ border: '1px solid #444', padding: 4 }}>Data</th>
                <th style={{ border: '1px solid #444', padding: 4 }}>
                  Material
                </th>
                <th style={{ border: '1px solid #444', padding: 4 }}>
                  Arquivo
                </th>
                <th style={{ border: '1px solid #444', padding: 4 }}>Pág</th>
                <th style={{ border: '1px solid #444', padding: 4 }}>Qtd</th>
                <th style={{ border: '1px solid #444', padding: 4 }}>Código</th>
                <th style={{ border: '1px solid #444', padding: 4 }}>Mesa</th>
                <th style={{ border: '1px solid #444', padding: 4 }}>
                  Máquina
                </th>
                <th style={{ border: '1px solid #444', padding: 4 }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {paginas.map((p) => {
                const arqRaw = p.arquivos;
                const arq = Array.isArray(arqRaw) ? arqRaw[0] : arqRaw;

                return (
                  <tr key={p.id}>
                    <td style={{ border: '1px solid #444', padding: 4 }}>
                      {arq?.data
                        ? new Date(arq.data).toLocaleDateString('pt-BR')
                        : '-'}
                    </td>
                    <td style={{ border: '1px solid #444', padding: 4 }}>
                      {arq?.material ?? '-'}
                    </td>
                    <td style={{ border: '1px solid #444', padding: 4 }}>
                      {arq?.nome_arquivo ?? '-'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #444',
                        padding: 4,
                        textAlign: 'center',
                      }}
                    >
                      {p.numero_pagina}
                    </td>
                    <td
                      style={{
                        border: '1px solid #444',
                        padding: 4,
                        textAlign: 'center',
                      }}
                    >
                      {arq?.qtd_paginas ?? '-'}
                    </td>
                    <td style={{ border: '1px solid #444', padding: 4 }}>
                      <code>{p.codigo}</code>
                    </td>
                    <td
                      style={{
                        border: '1px solid #444',
                        padding: 4,
                        textAlign: 'center',
                      }}
                    >
                      {p.mesa_batida ? '✅' : '⬜'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #444',
                        padding: 4,
                        textAlign: 'center',
                      }}
                    >
                      {p.maquina_batida ? '✅' : '⬜'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #444',
                        padding: 4,
                        textAlign: 'center',
                      }}
                    >
                      <button
                        style={{ padding: '4px 8px', cursor: 'pointer' }}
                        onClick={() => {
                          setCodigoSelecionado(p.codigo);
                          setCopiouImagem(false);
                        }}
                      >
                        Ver QR
                      </button>
                    </td>
                  </tr>
                );
              })}

              {paginas.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    style={{ textAlign: 'center', padding: 12 }}
                  >
                    Nenhuma página cadastrada ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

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
              {/* QR em canvas, ~4cm (150px) */}
              <QRCodeCanvas
                value={codigoSelecionado}
                size={150}
                ref={qrCanvasRef}
              />
            </div>

            {/* Texto logo abaixo do QR, como no exemplo */}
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
    </main>
  );
}
