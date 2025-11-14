// pages/bater/[tipo].tsx
import { useRouter } from 'next/router';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

type Pagina = {
  id: string;
  codigo: string;
  mesa_batida: boolean;
  maquina_batida: boolean;
};

export default function Bater() {
  const router = useRouter();
  const { tipo } = router.query; // 'mesa' ou 'maquina'

  const [codigo, setCodigo] = useState('');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [alerta, setAlerta] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // sempre deixar o foco no input (pra pistola de leitura funcionar lisinha)
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [tipo]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMensagem(null);
    setAlerta(null);

    const codigoTrim = codigo.trim();
    if (!codigoTrim) return;

    try {
      const { data, error } = await supabase
        .from('paginas')
        .select('*')
        .eq('codigo', codigoTrim)
        .single<Pagina>();

      if (error || !data) {
        console.error(error);
        setAlerta('Página não encontrada.');
        setCodigo('');
        inputRef.current?.focus();
        return;
      }

      const pagina = data;
      const agora = new Date().toISOString();

      if (tipo === 'mesa') {
        if (pagina.mesa_batida) {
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
      } else if (tipo === 'maquina') {
        if (pagina.maquina_batida) {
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
      } else {
        setAlerta('Tipo de batida inválido.');
      }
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

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <h1>{titulo}</h1>

      <button
        type="button"
        onClick={() => router.push('/')}
        style={{ marginBottom: 16 }}
      >
        Voltar
      </button>

      <p>Leia o código com o leitor (ou digite o código e aperte Enter).</p>

      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <input
          ref={inputRef}
          type="text"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          style={{ fontSize: 20, padding: 8, width: 320 }}
        />
      </form>

      {mensagem && (
        <p style={{ marginTop: 16, color: 'lightgreen' }}>{mensagem}</p>
      )}
      {alerta && (
        <p style={{ marginTop: 16, color: 'red', fontWeight: 'bold' }}>
          {alerta}
        </p>
      )}
    </main>
  );
}
