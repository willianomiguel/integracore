import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

// Moldura de tabela larga: rola para o lado e avisa, de forma discreta, quando há colunas escondidas à direita.
export const TabelaRolavel = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => {
  const theme = useTheme();
  const ref = useRef<HTMLDivElement | null>(null);
  const [precisaRolar, setPrecisaRolar] = useState(false);

  useEffect(() => {
    const elemento = ref.current;

    if (!elemento) return undefined;

    const medir = () => setPrecisaRolar(elemento.scrollWidth > elemento.clientWidth + 1);

    medir();

    if (typeof ResizeObserver === 'undefined') return undefined;

    const observador = new ResizeObserver(medir);

    observador.observe(elemento);

    return () => observador.disconnect();
  }, [children]);

  return (
    <>
      <div
        ref={ref}
        style={{
          border: `1px solid ${theme.border.color.light}`,
          borderRadius: theme.border.radius.md,
          overflowX: 'auto',
          background: theme.background.primary,
        }}
        role="region"
        aria-label={rotulo}
        tabIndex={0}
      >
        {children}
      </div>
      {precisaRolar ? (
        <Text size="xs" color="tertiary">
          Role para o lado para ver mais colunas.
        </Text>
      ) : null}
    </>
  );
};
