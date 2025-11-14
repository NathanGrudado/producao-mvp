// pages/adicionar-arquivo.tsx
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../lib/supabaseClient';

export default function AdicionarArquivo() {
  const [data, setData] = useState<string>('');
  const [material, setMaterial] = useState<string>('3M');
  const [nomeArquivo, setNomeArquivo] = useState<string>('');
  const [qtdPaginas, setQtdPaginas] = useState<number>(1);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMensagem(null);
    setCarregando(true);

    try {
      // 1) cria o arquivo
      const { data: arquivo, error: errArquivo } = await supabase
        .from('arquivos')
        .insert({
          data,
          material,
          nome_arquivo: nomeArquivo,
          qtd_paginas: qtdPaginas,
        })
        .select('*')
        .single();

      if (errArquivo || !arquivo) {
        console.error(errArquivo);
        setMensagem('Erro ao criar arquivo.');
        setCarregando(false);
        return;
      }

      // 2) gera as páginas
      const paginas = [];
      for (let i = 1; i <= qtdPaginas; i++) {
        // aqui você define o padrão do código que vai virar o QR
        const codigo = `${material.toLowerCase()} ${nomeArquivo}-${i}`;
        paginas.push({
          arquivo_id: arquivo.id,
          numero_pagina: i,
          codigo,
        });
      }

      const { error: errPaginas } = await supabase
        .from('paginas')
        .insert(paginas);

      if (errPaginas) {
        console.error(errPaginas);
        setMensagem('Arquivo criado, mas houve erro ao gerar as páginas.');
        setCarregando(false);
        return;
      }

      setMensagem('Arquivo e páginas criados com sucesso!');

      // se quiser já mandar para outra página depois:
      // router.push(`/etiquetas/${arquivo.id}`);
    } catch (error) {
      console.error(error);
      setMensagem('Erro inesperado.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <h1>Adicionar Arquivo</h1>

      <button
        type="button"
        onClick={() => router.push('/')}
        style={{ marginBottom: 16 }}
      >
        Voltar
      </button>

      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 400 }}
      >
        <label>
          Data:
          <input
            type="date"
            required
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </label>

        <label>
          Material:
          <select value={material} onChange={(e) => setMaterial(e.target.value)}>
            <option value="3M">3M</option>
            <option value="DTF">DTF</option>
            <option value="Transparente">Transparente</option>
            <option value="Ritrama">Ritrama</option>
          </select>
        </label>

        <label>
          Nome do arquivo:
          <input
            type="text"
            required
            value={nomeArquivo}
            onChange={(e) => setNomeArquivo(e.target.value)}
          />
        </label>

        <label>
          Quantidade de páginas:
          <input
            type="number"
            min={1}
            required
            value={qtdPaginas}
            onChange={(e) =>
              setQtdPaginas(parseInt(e.target.value || '1', 10))
            }
          />
        </label>

        <button
          type="submit"
          disabled={carregando}
          style={{ padding: 10, cursor: 'pointer' }}
        >
          {carregando ? 'Salvando...' : 'Salvar'}
        </button>
      </form>

      {mensagem && <p style={{ marginTop: 16 }}>{mensagem}</p>}
    </main>
  );
}
