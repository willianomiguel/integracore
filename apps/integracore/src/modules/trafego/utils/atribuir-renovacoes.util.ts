import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { ehAquisicao } from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';

// O que a compra nova de uma assinatura registrou sobre a origem (campanha e criativo).
export type OrigemDaAssinatura = {
  campanhaId: string | null;
  utmContent: string | null;
  utmMedium: string | null;
};

const vazio = (valor: string | null | undefined): boolean => !valor || valor.trim() === '';

// A assinatura só é a mesma dentro do mesmo gateway: um id igual vindo de outro gateway não pode herdar a origem.
export const chaveAssinatura = (venda: Pick<VendaExecutivo, 'gateway' | 'idAssinatura'>): string | null => {
  const id = venda.idAssinatura?.trim();

  return id ? `${venda.gateway ?? ''}|${id}` : null;
};

// Monta o mapa (gateway, idAssinatura) -> origem da COMPRA NOVA (venda de aquisição). Se houver mais de uma, vale a mais antiga.
export const origemPorAssinatura = (compras: VendaExecutivo[]): Map<string, OrigemDaAssinatura> => {
  const escolhidas = new Map<string, VendaExecutivo>();

  for (const compra of compras) {
    const id = chaveAssinatura(compra);

    if (!id || !ehAquisicao(compra)) continue;

    const atual = escolhidas.get(id);

    if (!atual || (compra.dataEvento ?? '') < (atual.dataEvento ?? '')) escolhidas.set(id, compra);
  }

  return new Map(
    [...escolhidas.entries()].map(([id, compra]) => [
      id,
      { campanhaId: compra.campanhaId ?? null, utmContent: compra.utmContent ?? null, utmMedium: compra.utmMedium ?? null },
    ]),
  );
};

export type RenovacoesAtribuidas = {
  // Vendas prontas para as tabelas: renovações/upgrades ganham a campanha e o criativo da compra nova da assinatura.
  vendas: VendaExecutivo[];
  // Renovações sem compra da mesma assinatura e sem campanha nem utm_content próprios: origem desconhecida.
  semOrigem: VendaExecutivo[];
};

// Regra: renovação/upgrade é da campanha e do criativo da COMPRA NOVA da mesma idAssinatura; sem essa compra, vale o
// campanhaId/utm_content da própria renovação; sem nenhum dos dois, fica em `semOrigem` (fora das tabelas e do ROI).
// Compra nova passa direto. Se a compra da assinatura foi orgânica, a renovação também é orgânica (não é "sem origem").
export const atribuirRenovacoes = (
  vendas: VendaExecutivo[],
  origens: Map<string, OrigemDaAssinatura>,
): RenovacoesAtribuidas => {
  const resultado: VendaExecutivo[] = [];
  const semOrigem: VendaExecutivo[] = [];

  for (const venda of vendas) {
    if (ehAquisicao(venda)) {
      resultado.push(venda);
      continue;
    }

    const chave = chaveAssinatura(venda);
    const origem = chave ? origens.get(chave) : undefined;

    if (origem) {
      resultado.push({ ...venda, campanhaId: origem.campanhaId, utmContent: origem.utmContent, utmMedium: origem.utmMedium });
    } else if (!vazio(venda.campanhaId) || !vazio(venda.utmContent)) {
      resultado.push(venda);
    } else {
      semOrigem.push(venda);
    }
  }

  return { vendas: resultado, semOrigem };
};
