import { useId, useState, type ReactNode } from 'react';
import { copyToClipboard } from 'integra-sdk/front-component';
import { Callout } from 'integra-ui/components/feedback';
import { IconCheck, IconCopy } from 'integra-ui/icon';
import { Tag } from 'integra-ui/primitives/data-display';
import { Button, Input } from 'integra-ui/primitives/input';
import { Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { type EstadoPasso } from 'src/modules/trafego/types/status-configuracao';

export type RetornoAcao = { tipo: 'ok' | 'erro'; texto: string };

const ROTULO_ESTADO: Record<EstadoPasso, { texto: string; cor: 'green' | 'yellow' | 'red' | 'gray' }> = {
  PRONTO: { texto: 'Funcionando', cor: 'green' },
  ESPERANDO: { texto: 'Esperando o primeiro dado', cor: 'yellow' },
  FALTA: { texto: 'Falta fazer', cor: 'red' },
  CONFERIR: { texto: 'Conferir você mesmo', cor: 'gray' },
};

export const EtiquetaEstado = ({ estado }: { estado: EstadoPasso }) => (
  <Tag color={ROTULO_ESTADO[estado].cor}>{ROTULO_ESTADO[estado].texto}</Tag>
);

// Resultado de uma ação (salvar, buscar, criar), anunciado ao leitor de tela.
export const Retorno = ({ retorno }: { retorno: RetornoAcao | null }) => (
  <div role="status" aria-live="polite">
    {retorno ? <Callout status={retorno.tipo === 'ok' ? 'success' : 'error'} title={retorno.texto} /> : null}
  </div>
);

// Texto para copiar, numa caixa de fonte fixa, com botão "Copiar" ao lado.
// Se a cópia falhar, avisa para copiar à mão (o texto fica selecionável).
export const BlocoCopiar = ({ texto, rotulo }: { texto: string; rotulo: string }) => {
  const theme = useTheme();
  const [estado, setEstado] = useState<'parado' | 'copiado' | 'falhou'>('parado');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing[1], marginTop: theme.spacing[2], minWidth: 0 }}>
      <div style={{ alignItems: 'stretch', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2], minWidth: 0 }}>
        <code
          style={{
            background: theme.background.tertiary,
            border: `1px solid ${theme.border.color.light}`,
            borderRadius: theme.border.radius.sm,
            color: theme.font.color.primary,
            flex: '1 1 260px',
            fontSize: theme.font.size.sm,
            minWidth: 0,
            overflowWrap: 'anywhere',
            padding: `${theme.spacing[2]} ${theme.spacing[3]}`,
            userSelect: 'all',
            whiteSpace: 'pre-wrap',
          }}
        >
          {texto}
        </code>
        <Button
          size="sm"
          variant="outline"
          title={rotulo}
          startIcon={estado === 'copiado' ? <IconCheck size={16} aria-hidden /> : <IconCopy size={16} aria-hidden />}
          onClick={async () => {
            try {
              await copyToClipboard(texto);
              setEstado('copiado');
              setTimeout(() => setEstado('parado'), 2000);
            } catch {
              setEstado('falhou');
            }
          }}
        >
          {estado === 'copiado' ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {estado === 'falhou' ? (
          <Text size="sm" color="secondary">
            Não deu para copiar sozinho. Selecione o texto da caixa e copie com Ctrl+C.
          </Text>
        ) : null}
      </div>
    </div>
  );
};

// Campo com rótulo visível e botão Salvar. O campo só é limpo quando o servidor confirma;
// se der erro, o valor continua ali para corrigir. Segredos ficam escondidos e nunca voltam do servidor.
export const CampoSalvar = ({
  rotulo,
  dica,
  segredo,
  jaSalvo,
  aoSalvar,
}: {
  rotulo: string;
  dica?: string;
  segredo?: boolean;
  jaSalvo: boolean;
  aoSalvar: (valor: string) => Promise<RetornoAcao>;
}) => {
  const theme = useTheme();
  const id = useId();
  const [valor, setValor] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [retorno, setRetorno] = useState<RetornoAcao | null>(null);

  const salvar = async () => {
    if (valor.trim() === '' || salvando) return;
    setSalvando(true);
    setRetorno(null);
    const resultado = await aoSalvar(valor);

    setRetorno(resultado);
    if (resultado.tipo === 'ok') setValor('');
    setSalvando(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing[2], marginTop: theme.spacing[2], minWidth: 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: theme.spacing[2] }}>
        <label style={{ display: 'flex', flex: '1 1 240px', flexDirection: 'column', gap: theme.spacing[1], minWidth: 0 }}>
          <Text size="sm" weight="medium">
            {rotulo}
          </Text>
          <Input
            type={segredo ? 'password' : 'text'}
            value={valor}
            placeholder={jaSalvo ? 'Já salvo. Cole outro só se quiser trocar.' : 'Cole aqui'}
            autoComplete={segredo ? 'new-password' : 'off'}
            spellCheck={false}
            aria-describedby={dica ? `${id}-dica` : undefined}
            aria-invalid={retorno?.tipo === 'erro'}
            onValueChange={(novo: string) => setValor(novo)}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter') void salvar();
            }}
          />
        </label>
        <Button size="sm" variant="solid" loading={salvando} disabled={valor.trim() === '' || salvando} onClick={() => void salvar()}>
          Salvar
        </Button>
      </div>
      {dica ? (
        <Text size="sm" color="tertiary" id={`${id}-dica`}>
          {dica}
        </Text>
      ) : null}
      <Retorno retorno={retorno} />
    </div>
  );
};

// Lista numerada de instruções (a ordem importa: é o caminho a seguir).
export const Instrucoes = ({ itens }: { itens: ReactNode[] }) => {
  const theme = useTheme();

  return (
    <ol
      style={{
        color: theme.font.color.secondary,
        display: 'flex',
        flexDirection: 'column',
        fontSize: theme.font.size.md,
        gap: theme.spacing[3],
        lineHeight: 1.5,
        margin: 0,
        paddingLeft: theme.spacing[5],
      }}
    >
      {itens.map((item, indice) => (
        <li key={indice} style={{ paddingLeft: theme.spacing[1] }}>
          <div style={{ minWidth: 0 }}>{item}</div>
        </li>
      ))}
    </ol>
  );
};

export const Destaque = ({ children }: { children: ReactNode }) => {
  const theme = useTheme();

  return <strong style={{ color: theme.font.color.primary, fontWeight: theme.font.weight.semiBold }}>{children}</strong>;
};
